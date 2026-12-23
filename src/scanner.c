#include "tree_sitter/alloc.h"
#include "tree_sitter/parser.h"

#include <string.h>

/// What whitespace, newlines, `end`, and `:` mean in Julia depends on the enclosing brackets. Tracking
/// that in the grammar would duplicate most of the parse table for each kind of bracket. Instead, the
/// scanner keeps a stack of contexts, and the grammar accepts the same tokens in all of them.
///
/// Since the parser accepts almost anything after an expression, the scanner must only return tokens
/// that make sense in the current context.

enum TokenType {
    NEWLINE,
    LPAREN,
    LBRACKET,
    LBRACE,
    CLOSE,
    END,
    TERNARY_COLON,
    QUOTE_COLON,
    SEPARATOR,
    BLOCK_START,
    SIGNATURE_START,
    TERNARY_START,
    GENERATOR_START,
    MACRO_START,
    MACRO_END,
    JUXTAPOSE,
    OPERATOR_VALUE,
    IMMEDIATE_STRING_START,
    IMMEDIATE_COMMAND_START,
    IMMEDIATE_SUFFIX,
    BLOCK_COMMENT_REST,
    CONTENT_CMD_1,
    CONTENT_CMD_1_RAW,
    CONTENT_CMD_3,
    CONTENT_CMD_3_RAW,
    CONTENT_STR_1,
    CONTENT_STR_1_RAW,
    CONTENT_STR_3,
    CONTENT_STR_3_RAW,
    END_CMD,
    END_STR,
    NEVER,
};

typedef enum {
    NONE,
    PAREN,         // (
    SQUARE,        // [ of an array
    INDEX,         // [ after an expression
    CURLY,         // {
    QUOTE,         // ( of a quote in an index, where `begin` and `end` are keywords again
    BLOCK,         // up to `end`. Only tracked inside of other contexts
    TERNARY,       // between ? and :
    MACRO,         // arguments of a macro call without parentheses
    SIGNATURE,     // of a function or macro, up to the body
    GENERATOR,     // after `for`, up to the closing bracket
    LITERAL_INDEX, // right before the [ in `2[1]`
    QUOTE_START,   // right before the ( of a QUOTE
} Context;

typedef struct {
    uint16_t len;
    uint8_t stack[TREE_SITTER_SERIALIZATION_BUFFER_SIZE];
} Scanner;

void *tree_sitter_julia_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }

void tree_sitter_julia_external_scanner_destroy(void *payload) { ts_free(payload); }

unsigned tree_sitter_julia_external_scanner_serialize(void *payload, char *buffer) {
    Scanner *s = payload;
    memcpy(buffer, s->stack, s->len);
    return s->len;
}

void tree_sitter_julia_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
    Scanner *s = payload;
    s->len = length;
    if (length) {
        memcpy(s->stack, buffer, length);
    }
}

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static inline void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

static inline bool emit(TSLexer *lexer, enum TokenType token) {
    lexer->result_symbol = token;
    return true;
}

// Contexts

static inline Context top(const Scanner *s) { return s->len ? s->stack[s->len - 1] : NONE; }

static inline void push(Scanner *s, Context context) {
    if (s->len < sizeof(s->stack)) {
        s->stack[s->len++] = context;
    }
}

static inline void pop(Scanner *s) {
    if (s->len) {
        s->len--;
    }
}

// The innermost bracket or block
static Context enclosing(const Scanner *s) {
    for (unsigned i = s->len; i > 0; i--) {
        Context c = s->stack[i - 1];
        if (c != MACRO && c != TERNARY && c != SIGNATURE && c != GENERATOR) {
            return c == QUOTE ? PAREN : c;
        }
    }
    return NONE;
}

static inline bool is_bracket(Context c) {
    return c == PAREN || c == QUOTE || c == SQUARE || c == INDEX || c == CURLY;
}

// Whether `if` is a filter, and newlines don't separate rows
static bool in_generator(const Scanner *s) {
    for (unsigned i = s->len; i > 0 && !is_bracket(s->stack[i - 1]) && s->stack[i - 1] != BLOCK; i--) {
        if (s->stack[i - 1] == GENERATOR) {
            return true;
        }
    }
    return false;
}

// Whether `begin` and `end` are indices
static bool in_index(const Scanner *s) {
    for (unsigned i = s->len; i > 0; i--) {
        Context c = s->stack[i - 1];
        if (c == INDEX || c == BLOCK || c == QUOTE) {
            return c == INDEX;
        }
    }
    return false;
}

// Characters

static inline bool is_space(int32_t c) {
    return c == ' ' || (c >= '\t' && c <= '\r') || c == 0x85 || c == 0xA0 || c == 0x1680 ||
           (c >= 0x2000 && c <= 0x200A) || c == 0x2028 || c == 0x2029 || c == 0x202F || c == 0x205F ||
           c == 0x3000 || c == 0xFEFF;
}

static inline bool is_digit(int32_t c) { return c >= '0' && c <= '9'; }

static bool is_identifier_start(int32_t c) {
    if (c < 0x80) {
        return c == '_' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
    }
    return c == 0xAA || c == 0xB0 || c == 0xB5 || c == 0xBA ||
           (c >= 0xC0 && c < 0x2000 && c != 0xD7 && c != 0xF7 && c != 0x387) || // Latin, Greek, ...
           (c >= 0x2100 && c < 0x2190 && c != 0x214B) ||                        // letterlike symbols
           (c >= 0x2200 && c <= 0x2207) || (c >= 0x220E && c <= 0x2211) ||      // quantifiers, sums
           (c >= 0x222B && c <= 0x2233) ||                                      // integrals
           c == 0x221E || c == 0x22A4 || c == 0x22A5 ||                         // infinity, top, bottom
           (c >= 0x2300 && c < 0x27C0 && c != 0x233F && c != 0x25B7) ||         // technical, shapes
           (c >= 0x2C00 && c < 0x2E00) || (c >= 0x3040 && c < 0xFE00) || c >= 0x10000;
}

static inline bool is_radical(int32_t c) { return c == 0x221A || c == 0x221B || c == 0x221C; }

// Operators that are only unary
static inline bool is_unary(int32_t c) { return c == '!' || c == 0xAC || is_radical(c); }

// Operators that are both unary and binary
static inline bool is_unary_and_binary(int32_t c) {
    return c == '+' || c == '-' || c == '~' || c == '&' || c == '$' || c == 0xB1 || c == 0x2213;
}

// Sub- and superscripts, primes: `a +ₚ b`
static inline bool is_operator_suffix(int32_t c) {
    return c == 0xB2 || c == 0xB3 || c == 0xB9 || (c >= 0x2B0 && c <= 0x2E3) || (c >= 0x1D2C && c <= 0x1DBF) ||
           (c >= 0x2032 && c <= 0x2037) || c == 0x2057 || (c >= 0x2070 && c <= 0x209C) || c == 0x2C7C || c == 0x2C7D;
}

// Words

typedef enum {
    WORD_OTHER,
    WORD_END,       // end
    WORD_CLAUSE,    // ends a block, but not the statement
    WORD_INFIX,     // can't start an expression
    WORD_AS,        // infix in imports
    WORD_GENERATOR, // starts an expression, or a clause in brackets
} Word;

static Word scan_word(TSLexer *lexer) {
    char word[8] = {0};
    unsigned len = 0;
    while (is_identifier_start(lexer->lookahead) || is_digit(lexer->lookahead) || lexer->lookahead == '!') {
        if (len == sizeof(word) - 1 || lexer->lookahead > 0x7F) {
            return WORD_OTHER;
        }
        word[len++] = (char)lexer->lookahead;
        advance(lexer);
    }
    static const struct {
        char text[8];
        Word word;
    } words[] = {
        {"end", WORD_END},        {"else", WORD_CLAUSE},   {"elseif", WORD_CLAUSE}, {"catch", WORD_CLAUSE},
        {"finally", WORD_CLAUSE}, {"in", WORD_INFIX},      {"isa", WORD_INFIX},     {"where", WORD_INFIX},
        {"do", WORD_INFIX},       {"for", WORD_GENERATOR}, {"if", WORD_GENERATOR},  {"as", WORD_AS},
    };
    for (unsigned i = 0; i < sizeof(words) / sizeof(words[0]); i++) {
        if (strcmp(word, words[i].text) == 0) {
            return words[i].word;
        }
    }
    return WORD_OTHER;
}

// Contents of strings and comments

static bool scan_content(TSLexer *lexer, enum TokenType content, char end_char, unsigned n_delim, bool interp) {
    // NOTE: Triple-quoted literals can contain single quotes, and non-standard literals have no
    // interpolations or escape sequences, except for \" and \`.
    enum TokenType end = (end_char == '"') ? END_STR : END_CMD;
    bool has_content = false;
    while (!lexer->eof(lexer)) {
        int32_t next = lexer->lookahead;
        lexer->mark_end(lexer);
        if (interp && (next == '$' || next == '\\')) {
            lexer->result_symbol = content;
            return has_content;
        } else if (next == '\\') {
            // In raw strings, only delimiters and backslashes before them can be escaped
            advance(lexer);
            next = lexer->lookahead;
            if (next == end_char || next == '\\') {
                lexer->result_symbol = content;
                return has_content;
            }
        } else if (next == end_char) {
            unsigned count = 0;
            while (count < n_delim && lexer->lookahead == end_char) {
                advance(lexer);
                count++;
            }
            if (count == n_delim) {
                if (has_content) {
                    return emit(lexer, content);
                }
                lexer->mark_end(lexer);
                return emit(lexer, end);
            }
            has_content = true;
            continue;
        }
        advance(lexer);
        has_content = true;
    }
    return false;
}

static bool scan_block_comment(TSLexer *lexer) {
    // NOTE: The first `#=` is scanned by tree-sitter
    unsigned depth = 1;
    while (!lexer->eof(lexer)) {
        int32_t c = lexer->lookahead;
        advance(lexer);
        if (c == '=' && lexer->lookahead == '#') {
            advance(lexer);
            if (--depth == 0) {
                lexer->mark_end(lexer);
                return emit(lexer, BLOCK_COMMENT_REST);
            }
        } else if (c == '#' && lexer->lookahead == '=') {
            advance(lexer);
            depth++;
        }
    }
    return false;
}

// Whether something other than an operator follows a block comment
static bool scan_after_comment(TSLexer *lexer) {
    while (lexer->lookahead == '#') {
        advance(lexer);
        if (lexer->lookahead != '=') {
            return false;
        }
        advance(lexer);
        unsigned depth = 1;
        while (depth > 0 && !lexer->eof(lexer)) {
            int32_t c = lexer->lookahead;
            advance(lexer);
            if (c == '=' && lexer->lookahead == '#') {
                advance(lexer);
                depth--;
            } else if (c == '#' && lexer->lookahead == '=') {
                advance(lexer);
                depth++;
            }
        }
        while (is_space(lexer->lookahead) && lexer->lookahead != '\n' && !lexer->eof(lexer)) {
            advance(lexer);
        }
    }
    int32_t c = lexer->lookahead;
    return is_digit(c) || c == '"' || c == '`' || c == '@' ||
           (is_identifier_start(c) && scan_word(lexer) == WORD_OTHER);
}

// Tokens

static bool end_macro(Scanner *s, TSLexer *lexer) {
    pop(s);
    return emit(lexer, MACRO_END);
}

static bool open_bracket(Scanner *s, TSLexer *lexer, enum TokenType token, Context context) {
    if (top(s) == LITERAL_INDEX) {
        pop(s);
        context = INDEX;
    } else if (top(s) == QUOTE_START) {
        pop(s);
        context = QUOTE;
    }
    advance(lexer);
    lexer->mark_end(lexer);
    push(s, context);
    return emit(lexer, token);
}

// Close a bracket or ternary without its closing token
static bool close_unclosed(Scanner *s, TSLexer *lexer) {
    if (top(s) == GENERATOR) {
        pop(s);
    }
    pop(s);
    return emit(lexer, CLOSE);
}

static bool close_bracket(Scanner *s, TSLexer *lexer, const bool *valid, int32_t c) {
    unsigned match = s->len;
    while (match > 0) {
        Context open = s->stack[match - 1];
        if (c == ')' ? (open == PAREN || open == QUOTE) : c == ']' ? (open == SQUARE || open == INDEX) : open == CURLY) {
            break;
        }
        match--;
    }
    if (match == 0) {
        return false;
    }
    // Close anything left open inside of the matching bracket, since the parser can't tell brackets apart
    while (s->len > match) {
        Context open = top(s);
        pop(s);
        if (open == BLOCK && valid[END]) {
            return emit(lexer, END);
        }
        if (is_bracket(open) || (open == TERNARY && valid[TERNARY_COLON])) {
            return emit(lexer, CLOSE);
        }
    }
    pop(s);
    advance(lexer);
    lexer->mark_end(lexer);
    return emit(lexer, CLOSE);
}

static bool end_block(Scanner *s, TSLexer *lexer, const bool *valid) {
    // Close anything left open inside of the block
    while (s->len && top(s) != BLOCK) {
        if (top(s) == MACRO && valid[MACRO_END]) {
            return end_macro(s, lexer);
        }
        if ((is_bracket(top(s)) || top(s) == GENERATOR) && valid[CLOSE]) {
            return close_unclosed(s, lexer);
        }
        pop(s);
    }
    pop(s);
    lexer->mark_end(lexer);
    return emit(lexer, END);
}

// Whether a prefix operator is used as a value: `map(-, xs)`, `Dict(- => 1)`
static bool scan_operator_value(const Scanner *s, TSLexer *lexer) {
    if (lexer->lookahead == '.') {
        advance(lexer);
    }
    int32_t op = lexer->lookahead;
    advance(lexer);
    int32_t c = lexer->lookahead;
    if (op == '<' || op == '>') {
        if (c != ':') {
            return false;
        }
        advance(lexer);
    } else if (!(is_unary(op) || (is_unary_and_binary(op) && op != '$')) || c == '=' ||
               (c == op && (c == '+' || c == '-' || c == '&')) || (op == '-' && c == '>')) {
        return false; // another operator, like `!=` or `->`
    }
    while (!lexer->eof(lexer) && is_space(lexer->lookahead) && lexer->lookahead != '\n') {
        advance(lexer);
    }
    c = lexer->lookahead;
    if (lexer->eof(lexer) || c == '\n' || (c < 0x80 && c != 0 && strchr(",)]};=*/%^|&?\\#", c))) {
        return emit(lexer, OPERATOR_VALUE);
    }
    if (c == '<' || c == '>' || c == '.') {
        advance(lexer);
        if (c == '.' ? !is_digit(lexer->lookahead) : lexer->lookahead != ':') {
            return emit(lexer, OPERATOR_VALUE);
        }
    } else if (c == 'i' || c == 'w') {
        if (scan_word(lexer) == WORD_INFIX && lexer->lookahead != '(') { // but not `!isa(a, b)`
            return emit(lexer, OPERATOR_VALUE);
        }
    } else if (c == 'e') {
        if (scan_word(lexer) == WORD_END && !in_index(s)) {
            return emit(lexer, OPERATOR_VALUE); // `function + end`
        }
    }
    return false;
}

// In error recovery, any token is valid. Only return tokens with contents that help to resynchronize:
// newlines, brackets, and `end`.
static bool scan_recovery(Scanner *s, TSLexer *lexer, const bool *valid) {
    bool space = false;
    bool newline = false;
    while (is_space(lexer->lookahead) && !lexer->eof(lexer)) {
        space = true;
        if (lexer->lookahead == '\n') {
            newline = true;
            skip(lexer);
            lexer->mark_end(lexer);
            if (!is_bracket(enclosing(s))) {
                return emit(lexer, NEWLINE);
            }
            // If this line starts a new expression, assume that the brackets weren't closed
            bool indented = is_space(lexer->lookahead);
            while (is_space(lexer->lookahead) && lexer->lookahead != '\n' && !lexer->eof(lexer)) {
                skip(lexer);
            }
            if (is_identifier_start(lexer->lookahead) || lexer->lookahead == '@') {
                while (s->len && (top(s) != BLOCK || !indented)) {
                    pop(s);
                }
                return emit(lexer, NEWLINE);
            }
        } else {
            skip(lexer);
        }
    }
    int32_t c = lexer->lookahead;
    switch (c) {
        case '(':
            return open_bracket(s, lexer, LPAREN, PAREN);
        case '[':
            return open_bracket(s, lexer, LBRACKET, space ? SQUARE : INDEX);
        case '{':
            return open_bracket(s, lexer, LBRACE, CURLY);
        case ')':
        case ']':
        case '}':
            return close_bracket(s, lexer, valid, c);
        case 'e':
            if (scan_word(lexer) == WORD_END && (newline || !in_index(s))) {
                return end_block(s, lexer, valid);
            }
            return false;
        default:
            return false;
    }
}

static void skip_line_space(TSLexer *lexer) {
    while (is_space(lexer->lookahead) && lexer->lookahead != '\n' && !lexer->eof(lexer)) {
        advance(lexer);
    }
}

// After `end` at the start of a line in an index: whether it ends a block, so that the bracket was never closed
static bool scan_is_block_end(TSLexer *lexer) {
    skip_line_space(lexer);
    if (lexer->lookahead != '\n' && lexer->lookahead != '#' && !lexer->eof(lexer)) {
        return false;
    }
    while (is_space(lexer->lookahead) && !lexer->eof(lexer)) {
        advance(lexer);
    }
    int32_t c = lexer->lookahead;
    return c != ')' && c != ']' && c != '}' && c != ',';
}

// Where the scanner is, after skipping whitespace
typedef struct {
    bool after;           // an expression can end here
    bool before;          // an expression can start here
    bool space;           // there was whitespace
    bool newline;         // there was a newline
    unsigned skipped;     // amount of whitespace since then
    bool in_macro;        // the arguments of a macro call can end here
    bool separated;       // whitespace can separate two expressions here
    bool space_sensitive; // `a -b` are two expressions
} Position;

static bool emit_separator(Scanner *s, TSLexer *lexer, const bool *valid) {
    if (valid[MACRO_START]) {
        push(s, MACRO);
        return emit(lexer, MACRO_START);
    }
    if (top(s) == SIGNATURE) {
        pop(s);
    }
    return emit(lexer, SEPARATOR);
}

// Whether the next line continues the row of an array. If `moved` is set, no other token can be scanned, except
// for the start of a `generator`.
static bool scan_row_continuation(TSLexer *lexer, bool *moved, bool *generator) {
    for (;;) {
        while (is_space(lexer->lookahead) && !lexer->eof(lexer)) {
            skip(lexer);
        }
        if (lexer->lookahead != '#') {
            break;
        }
        *moved = true;
        while (lexer->lookahead != '\n' && !lexer->eof(lexer)) {
            skip(lexer);
        }
    }
    int32_t c = lexer->lookahead;
    if (c == 'f' && scan_word(lexer) == WORD_GENERATOR) {
        *generator = !*moved; // comments come first
        *moved = true;
        return true;
    }
    return c == ']' || c == ',' || lexer->eof(lexer);
}

static bool scan_before_comment(Scanner *s, TSLexer *lexer, const bool *valid, const Position *p) {
    Context context = enclosing(s);
    bool sensitive = valid[MACRO_START] ||
                     (valid[SEPARATOR] && (top(s) == MACRO || context == SQUARE || context == INDEX));
    if (p->space && !p->before && sensitive && scan_after_comment(lexer)) {
        if (valid[MACRO_START]) {
            push(s, MACRO);
            return emit(lexer, MACRO_START);
        }
        return emit(lexer, SEPARATOR);
    }
    // A line comment after the arguments isn't part of the macro call
    if (lexer->lookahead == '#') {
        advance(lexer);
    }
    return p->in_macro && context != PAREN && context != CURLY && lexer->lookahead != '=' && end_macro(s, lexer);
}

// Whether the clause keyword or `end` that was just scanned starts a line. This matters if the newline was a token.
static bool is_first_word(TSLexer *lexer, const Position *p, Word word, int32_t first) {
    unsigned length = lexer->get_column(lexer) - p->skipped;
    if (word == WORD_END) {
        return length == strlen("end");
    }
    switch (first) {
        case 'c':
            return length == strlen("catch");
        case 'f':
            return length == strlen("finally");
        default:
            return length == strlen("else") || length == strlen("elseif");
    }
}

static bool scan_before_word(Scanner *s, TSLexer *lexer, const bool *valid, const Position *p, bool unclosed) {
    if (p->after && p->before && valid[SEPARATOR] && lexer->lookahead == 'i') {
        // `return isa(a, b)`
        return scan_word(lexer) == WORD_INFIX && (lexer->lookahead == '(' || lexer->lookahead == '\n') &&
               emit(lexer, SEPARATOR);
    }
    int32_t first = lexer->lookahead;
    bool in_bracket = is_bracket(top(s)) || top(s) == TERNARY || top(s) == GENERATOR;
    bool generator = first == 'f' && valid[GENERATOR_START] && !valid[MACRO_START] && p->after && !p->before &&
                     top(s) != SIGNATURE && is_bracket(enclosing(s));
    bool closes = (first == 'e' || first == 'c' || first == 'f') && in_bracket; // unclosed, before `end` or `else`
    // Keywords are names after a dot (`x.end`), where brackets aren't valid
    if (p->before && !valid[LBRACKET]) {
        return false;
    }
    // `x = end`: the expression is incomplete, since `end` is never a name outside of indices
    bool incomplete = first == 'e' && p->before;
    if (!p->separated && !valid[END] && !p->in_macro && !unclosed && !closes && !incomplete && !generator) {
        return false;
    }
    Word word = scan_word(lexer);
    if (word == WORD_END || word == WORD_CLAUSE) {
        if (p->in_macro) {
            return end_macro(s, lexer);
        }
        if (in_bracket && (p->before || p->after)) {
            // Only close brackets if this starts or ends a line
            bool starts_line = p->newline || (is_space(lexer->lookahead) && is_first_word(lexer, p, word, first));
            if (word == WORD_CLAUSE ? starts_line
                : in_index(s)       ? starts_line && scan_is_block_end(lexer)
                                    : starts_line || scan_is_block_end(lexer)) {
                return close_unclosed(s, lexer);
            }
            return false;
        }
        if (word == WORD_CLAUSE || in_index(s) || !(valid[END] || incomplete)) {
            return false;
        }
        return end_block(s, lexer, valid);
    }
    switch (word) {
        case WORD_END:
        case WORD_CLAUSE:
            return false;
        case WORD_INFIX:
            if (!valid[MACRO_START]) {
                return false;
            }
            break; // `@m isa(a, b)`
        case WORD_AS:
            if (!p->space_sensitive) {
                return false;
            }
            break;
        case WORD_GENERATOR:
            if (p->in_macro && !valid[MACRO_START] && (generator || in_generator(s))) {
                return end_macro(s, lexer);
            }
            if (generator) {
                if (!in_generator(s)) {
                    push(s, GENERATOR);
                }
                return emit(lexer, GENERATOR_START);
            }
            if (in_generator(s) && p->after && !p->before) {
                return false; // filter
            }
            break;
        case WORD_OTHER:
            break;
    }
    if (unclosed) {
        return close_unclosed(s, lexer);
    }
    return p->separated && emit_separator(s, lexer, valid);
}

// Part of a ternary, start of a quote, or neither: ranges and types are left to the grammar
static bool scan_colon(Scanner *s, TSLexer *lexer, const bool *valid, const Position *p) {
    advance(lexer);
    int32_t next = lexer->lookahead;
    if (p->after && next != ':' && next != '=' && (p->space || is_space(next))) {
        if (p->in_macro && s->len > 1 && s->stack[s->len - 2] == TERNARY) {
            return end_macro(s, lexer);
        }
        if (top(s) == TERNARY) {
            pop(s);
            lexer->mark_end(lexer);
            return emit(lexer, TERNARY_COLON);
        }
    }
    bool quote = !is_space(next) && !lexer->eof(lexer) && next != ':' && next != ',' && next != ')' && next != ']' &&
                 next != '}' && next != ';' && next != '#';
    if (quote && p->before) {
        if (next == '(' && in_index(s)) {
            push(s, QUOTE_START);
        }
        lexer->mark_end(lexer);
        return emit(lexer, QUOTE_COLON);
    }
    if ((quote && next != '=' && p->separated && p->space_sensitive) ||
        (valid[MACRO_START] && p->space && next == ':')) {
        return emit_separator(s, lexer, valid);
    }
    return false;
}

// Whether something other than a word, bracket or colon starts a new expression after whitespace
static bool scan_separator(Scanner *s, TSLexer *lexer, const bool *valid, const Position *p) {
    int32_t c = lexer->lookahead;
    if (is_digit(c) || c == '"' || c == '`' || c == '\'' || c == '@') {
        return emit_separator(s, lexer, valid);
    }
    if (c == '.') {
        advance(lexer);
        int32_t next = lexer->lookahead;
        return (is_digit(next) || (valid[MACRO_START] && (is_unary(next) || is_unary_and_binary(next)))) &&
               emit_separator(s, lexer, valid);
    }
    if (is_unary(c) || c == '$') {
        advance(lexer);
        if (lexer->lookahead != '=') {
            return emit_separator(s, lexer, valid);
        }
        while (lexer->lookahead == '=') {
            advance(lexer);
        }
        // `@m !=(a, b)`
        return valid[MACRO_START] && lexer->lookahead == '(' && emit_separator(s, lexer, valid);
    }
    if (is_unary_and_binary(c) && p->space_sensitive) {
        advance(lexer);
        int32_t next = lexer->lookahead;
        bool longer = next == '=' || is_operator_suffix(next) || (next == c && c != '~') || (c == '-' && next == '>');
        return !longer && (valid[MACRO_START] || !is_space(next)) && emit_separator(s, lexer, valid);
    }
    if (valid[MACRO_START] && c != ',') {
        // `@m *(a, b)`
        while (!is_space(lexer->lookahead) && !lexer->eof(lexer) && lexer->lookahead != '(') {
            advance(lexer);
        }
        return lexer->lookahead == '(' && emit_separator(s, lexer, valid);
    }
    return false;
}

bool tree_sitter_julia_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid) {
    Scanner *s = payload;

    // Only error recovery accepts contents of both comments and strings
    if (valid[BLOCK_COMMENT_REST] && valid[CONTENT_STR_1]) {
        return scan_recovery(s, lexer, valid);
    }

    if (valid[CONTENT_STR_1]) return scan_content(lexer, CONTENT_STR_1, '"', 1, true);
    if (valid[CONTENT_STR_3]) return scan_content(lexer, CONTENT_STR_3, '"', 3, true);
    if (valid[CONTENT_CMD_1]) return scan_content(lexer, CONTENT_CMD_1, '`', 1, true);
    if (valid[CONTENT_CMD_3]) return scan_content(lexer, CONTENT_CMD_3, '`', 3, true);
    if (valid[CONTENT_STR_1_RAW]) return scan_content(lexer, CONTENT_STR_1_RAW, '"', 1, false);
    if (valid[CONTENT_STR_3_RAW]) return scan_content(lexer, CONTENT_STR_3_RAW, '"', 3, false);
    if (valid[CONTENT_CMD_1_RAW]) return scan_content(lexer, CONTENT_CMD_1_RAW, '`', 1, false);
    if (valid[CONTENT_CMD_3_RAW]) return scan_content(lexer, CONTENT_CMD_3_RAW, '`', 3, false);
    if (valid[BLOCK_COMMENT_REST]) return scan_block_comment(lexer);

    // NOTE: Both are possible after `return`
    Position p = {.after = valid[TERNARY_COLON], .before = valid[QUOTE_COLON]};

    if (valid[TERNARY_START]) {
        push(s, TERNARY);
        return emit(lexer, TERNARY_START);
    }
    if (valid[BLOCK_START] && !(p.after && in_index(s))) {
        if (s->len) {
            push(s, BLOCK);
        }
        return emit(lexer, BLOCK_START);
    }
    if (valid[SIGNATURE_START]) {
        if (s->len) {
            push(s, BLOCK);
        }
        push(s, SIGNATURE);
        return emit(lexer, SIGNATURE_START);
    }

    lexer->mark_end(lexer);
    int32_t c = lexer->lookahead;

    // `@m"..."` is a macro call even without a space
    if (valid[MACRO_START] && (c == '"' || c == '`')) {
        push(s, MACRO);
        return emit(lexer, MACRO_START);
    }

    if (valid[IMMEDIATE_STRING_START] && c == '"') {
        return emit(lexer, IMMEDIATE_STRING_START);
    }
    if (valid[IMMEDIATE_COMMAND_START] && c == '`') {
        return emit(lexer, IMMEDIATE_COMMAND_START);
    }
    if (valid[IMMEDIATE_SUFFIX] && (is_identifier_start(c) || is_digit(c))) {
        while (is_identifier_start(lexer->lookahead) || is_digit(lexer->lookahead)) {
            advance(lexer);
        }
        lexer->mark_end(lexer);
        return emit(lexer, IMMEDIATE_SUFFIX);
    }
    if (valid[JUXTAPOSE]) {
        if (is_radical(c) || c == '$' || (c == '(' && !valid[LPAREN]) || (c == '[' && !valid[LBRACKET])) {
            if (c == '[') {
                push(s, LITERAL_INDEX);
            }
            return emit(lexer, JUXTAPOSE);
        }
        if (is_identifier_start(c)) {
            Word word = scan_word(lexer);
            if (word == WORD_OTHER || word == WORD_AS) {
                return emit(lexer, JUXTAPOSE);
            }
            if (word == WORD_END && valid[END] && !in_index(s)) {
                return end_block(s, lexer, valid); // `begin (a)end`
            }
            return false;
        }
    }

    while (is_space(lexer->lookahead) && !lexer->eof(lexer)) {
        p.space = true;
        p.newline |= lexer->lookahead == '\n';
        p.skipped = lexer->lookahead == '\n' ? 0 : p.skipped + 1;
        if (lexer->lookahead == '\n' && (valid[NEWLINE] || valid[MACRO_END])) {
            Context context = enclosing(s);
            if (top(s) == MACRO && valid[MACRO_END] && context != PAREN && context != CURLY) {
                return end_macro(s, lexer);
            }
            if (valid[NEWLINE] && top(s) != TERNARY && (context == NONE || context == BLOCK)) {
                if (top(s) == SIGNATURE) {
                    pop(s);
                }
                skip(lexer);
                lexer->mark_end(lexer);
                return emit(lexer, NEWLINE);
            }
            if (valid[NEWLINE] && (context == SQUARE || context == INDEX) && !in_generator(s)) {
                skip(lexer);
                lexer->mark_end(lexer);
                bool moved = false;
                bool generator = false;
                if (!scan_row_continuation(lexer, &moved, &generator)) {
                    return emit(lexer, NEWLINE);
                }
                if (generator && valid[GENERATOR_START]) {
                    push(s, GENERATOR);
                    return emit(lexer, GENERATOR_START);
                }
                if (moved) {
                    return false;
                }
                break;
            }
        }
        skip(lexer);
    }
    c = lexer->lookahead;

    p.in_macro = top(s) == MACRO && valid[MACRO_END];
    p.separated = p.space && !p.before && (valid[SEPARATOR] || valid[MACRO_START]);
    p.space_sensitive = top(s) == MACRO || top(s) == SIGNATURE || valid[MACRO_START] ||
                        (top(s) != TERNARY && (enclosing(s) == SQUARE || enclosing(s) == INDEX));

    if (lexer->eof(lexer)) {
        return p.in_macro && end_macro(s, lexer);
    }

    // Without an operator, the next line can't continue an expression in parentheses or braces, so the
    // bracket was never closed. The same goes for a ternary without a colon.
    bool unclosed = p.newline && p.after && !p.before && valid[CLOSE] &&
                    (top(s) == PAREN || top(s) == QUOTE || top(s) == CURLY || top(s) == TERNARY ||
                     top(s) == GENERATOR);

    if (is_identifier_start(c)) {
        return scan_before_word(s, lexer, valid, &p, unclosed);
    }

    switch (c) {
        case '#':
            return scan_before_comment(s, lexer, valid, &p);
        case ')':
        case ']':
        case '}':
            if (p.in_macro) {
                return end_macro(s, lexer);
            }
            return (p.after || p.before || valid[CLOSE]) && close_bracket(s, lexer, valid, c);
        case ';':
            if (top(s) == SIGNATURE && valid[SEPARATOR]) {
                pop(s);
                return emit(lexer, SEPARATOR);
            }
            return p.in_macro && end_macro(s, lexer);
        case '(':
        case '[':
        case '{': {
            if (unclosed) {
                return close_unclosed(s, lexer);
            }
            if (p.separated) {
                return emit_separator(s, lexer, valid);
            }
            enum TokenType token = c == '(' ? LPAREN : c == '[' ? LBRACKET : LBRACE;
            Context context = c == '(' ? PAREN : c == '{' ? CURLY : p.after && !p.before ? INDEX : SQUARE;
            return valid[token] && open_bracket(s, lexer, token, context);
        }
        case ':':
            return scan_colon(s, lexer, valid, &p);
        case '@':
        case '"':
        case '`':
            if (unclosed) {
                return close_unclosed(s, lexer);
            }
            break;
        default:
            break;
    }

    if (p.separated) {
        return scan_separator(s, lexer, valid, &p);
    }

    lexer->mark_end(lexer);
    return valid[OPERATOR_VALUE] && scan_operator_value(s, lexer);
}
