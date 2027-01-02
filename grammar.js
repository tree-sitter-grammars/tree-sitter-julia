/**
 * @file Julia grammar for tree-sitter
 * @author Max Brunsfeld <maxbrunsfeld@gmail.com>
 * @author Sergio A. Vargas <savargasqu+git@unal.edu.co>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = [
  'afunc',
  'pair',
  'conditional',
  'arrow',
  'lazy_or',
  'lazy_and',
  'comparison',
  'pipe_left',
  'pipe_right',
  'colon',
  'plus',
  'times',
  'rational',
  'bitshift',
  'subtype',
  'where',
  'juxt',
  'prefix',
  'power',
  'decl',
  'dot',
].reduce((result, name, index) => {
  result[name] = index + 10;
  return result;
}, {});

PREC.array = -1;
PREC.tuple = -1;
PREC.assign = -2;
PREC.stmt = -3;
PREC.macro_arg = -4;
PREC.follow = -20;
PREC.binding = 40;

const OPERATORS = {
  assignment: `
    += -= *= /= //= \\= ^= %= <<= >>= >>>= |= &=
    −= ÷= ⊻= ≔ ⩴ ≕
  `,

  arrow: `
    <-- --> <-->
    ← → ↔ ↚ ↛ ↞ ↠ ↢ ↣ ↦ ↤ ↮ ⇎ ⇍ ⇏ ⇐ ⇒ ⇔ ⇴ ⇶ ⇷ ⇸ ⇹ ⇺ ⇻ ⇼ ⇽ ⇾ ⇿ ⟵ ⟶ ⟷ ⟹ ⟺ ⟻ ⟼ ⟽ ⟾ ⟿
    ⤀ ⤁ ⤂ ⤃ ⤄ ⤅ ⤆ ⤇ ⤌ ⤍ ⤎ ⤏ ⤐ ⤑ ⤔ ⤕ ⤖ ⤗ ⤘ ⤝ ⤞ ⤟ ⤠ ⥄ ⥅ ⥆ ⥇ ⥈ ⥊ ⥋ ⥎ ⥐ ⥒ ⥓ ⥖ ⥗ ⥚ ⥛ ⥞
    ⥟ ⥢ ⥤ ⥦ ⥧ ⥨ ⥩ ⥪ ⥫ ⥬ ⥭ ⥰ ⧴ ⬱ ⬰ ⬲ ⬳ ⬴ ⬵ ⬶ ⬷ ⬸ ⬹ ⬺ ⬻ ⬼ ⬽ ⬾ ⬿ ⭀ ⭁ ⭂ ⭃ ⥷ ⭄ ⥺ ⭇ ⭈ ⭉
    ⭊ ⭋ ⭌ ￩ ￫ ⇜ ⇝ ↜ ↝ ↩ ↪ ↫ ↬ ↼ ↽ ⇀ ⇁ ⇄ ⇆ ⇇ ⇉ ⇋ ⇌ ⇚ ⇛ ⇠ ⇢ ↷ ↶ ↺ ↻
  `,

  comparison: `
    > < >= <= == === != !==
    ≥ ≤ ≡ ≠ ≢ ∉ ∋ ∌ ⊆ ⊈ ⊂ ⊄ ⊊ ∝ ∊ ∍ ∥ ∦ ∷ ∺ ∻ ∽ ∾ ≁ ≃ ≂ ≄ ≅ ≆ ≇ ≈ ≉ ≊ ≋ ≌ ≍ ≎ ≐
    ≑ ≒ ≓ ≖ ≗ ≘ ≙ ≚ ≛ ≜ ≝ ≞ ≟ ≣ ≦ ≧ ≨ ≩ ≪ ≫ ≬ ≭ ≮ ≯ ≰ ≱ ≲ ≳ ≴ ≵ ≶ ≷ ≸ ≹ ≺ ≻ ≼ ≽ ≾
    ≿ ⊀ ⊁ ⊃ ⊅ ⊇ ⊉ ⊋ ⊏ ⊐ ⊑ ⊒ ⊜ ⊩ ⊬ ⊮ ⊰ ⊱ ⊲ ⊳ ⊴ ⊵ ⊶ ⊷ ⋍ ⋐ ⋑ ⋕ ⋖ ⋗ ⋘ ⋙ ⋚ ⋛ ⋜ ⋝ ⋞ ⋟ ⋠
    ⋡ ⋢ ⋣ ⋤ ⋥ ⋦ ⋧ ⋨ ⋩ ⋪ ⋫ ⋬ ⋭ ⋲ ⋳ ⋴ ⋵ ⋶ ⋷ ⋸ ⋹ ⋺ ⋻ ⋼ ⋽ ⋾ ⋿ ⟈ ⟉ ⟒ ⦷ ⧀ ⧁ ⧡ ⧣ ⧤ ⧥ ⩦ ⩧
    ⩪ ⩫ ⩬ ⩭ ⩮ ⩯ ⩰ ⩱ ⩲ ⩳ ⩵ ⩶ ⩷ ⩸ ⩹ ⩺ ⩻ ⩼ ⩽ ⩾ ⩿ ⪀ ⪁ ⪂ ⪃ ⪄ ⪅ ⪆ ⪇ ⪈ ⪉ ⪊ ⪋ ⪌ ⪍ ⪎ ⪏ ⪐ ⪑
    ⪒ ⪓ ⪔ ⪕ ⪖ ⪗ ⪘ ⪙ ⪚ ⪛ ⪜ ⪝ ⪞ ⪟ ⪠ ⪡ ⪢ ⪣ ⪤ ⪥ ⪦ ⪧ ⪨ ⪩ ⪪ ⪫ ⪬ ⪭ ⪮ ⪯ ⪰ ⪱ ⪲ ⪳ ⪴ ⪵ ⪶ ⪷ ⪸
    ⪹ ⪺ ⪻ ⪼ ⪽ ⪾ ⪿ ⫀ ⫁ ⫂ ⫃ ⫄ ⫅ ⫆ ⫇ ⫈ ⫉ ⫊ ⫋ ⫌ ⫍ ⫎ ⫏ ⫐ ⫑ ⫒ ⫓ ⫔ ⫕ ⫖ ⫗ ⫘ ⫙ ⫷ ⫸ ⫹ ⫺ ⊢ ⊣
    ⟂ ⫪ ⫫
  `,

  ellipsis: '… ⁝ ⋮ ⋱ ⋰ ⋯',

  plus: `
    ++ |
    − ¦ ⊕ ⊖ ⊞ ⊟ ∪ ∨ ⊔ ∔ ∸ ≏ ⊎ ⊻ ⊽ ⋎ ⋓ ⟇ ⧺ ⧻ ⨈ ⨢ ⨣ ⨤ ⨥ ⨦ ⨧ ⨨ ⨩ ⨪ ⨫ ⨬ ⨭ ⨮ ⨹ ⨺ ⩁ ⩂ ⩅
    ⩊ ⩌ ⩏ ⩐ ⩒ ⩔ ⩖ ⩗ ⩛ ⩝ ⩡ ⩢ ⩣
  `,

  times: `
    * / % \\
    ⌿ ÷ · · ⋅ ∘ × ∩ ∧ ⊗ ⊘ ⊙ ⊚ ⊛ ⊠ ⊡ ⊓ ∗ ∙ ∤ ⅋ ≀ ⊼ ⋄ ⋆ ⋇ ⋉ ⋊ ⋋ ⋌ ⋏ ⋒ ⟑ ⦸ ⦼ ⦾ ⦿ ⧶ ⧷
    ⨇ ⨰ ⨱ ⨲ ⨳ ⨴ ⨵ ⨶ ⨷ ⨸ ⨻ ⨼ ⨽ ⩀ ⩃ ⩄ ⩋ ⩍ ⩎ ⩑ ⩓ ⩕ ⩘ ⩚ ⩜ ⩞ ⩟ ⩠ ⫛ ⊍ ▷ ⨝ ⟕ ⟖ ⟗ ⨟
  `,

  bitshift: '<< >> >>>',

  power: `
    ^
    ↑ ↓ ⇵ ⟰ ⟱ ⤈ ⤉ ⤊ ⤋ ⤒ ⤓ ⥉ ⥌ ⥍ ⥏ ⥑ ⥔ ⥕ ⥘ ⥙ ⥜ ⥝ ⥠ ⥡ ⥣ ⥥ ⥮ ⥯ ￪ ￬
  `,

  unary: '! ¬ √ ∛ ∜',

  unary_plus: '+ - ± ∓',
};

const ESCAPE_SEQUENCE = token(seq(
  '\\',
  choice(
    /[^uUx0-7]/,
    /u[0-9a-fA-F]{1,4}/,
    /U[0-9a-fA-F]{1,8}/,
    /[0-7]{1,3}/,
    /x[0-9a-fA-F]{1,2}/,
  ),
));

// Keywords that can be quoted. Some still fail depending on the context.
const KEYWORDS = choice(
  'baremodule',
  'module',
  'abstract',
  'primitive',
  'mutable',
  'struct',
  'quote',
  'let',
  'if',
  'else',
  'elseif',
  'try',
  'catch',
  'finally',
  'for',
  'while',
  'break',
  'continue',
  'using',
  'import',
  'const',
  'global',
  'local',
  'end',
  'where',
  'in',
  'isa',
);

const OPERATOR_SUFFIX = /[²³¹ʰʲʳʷʸˡˢˣᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁᵂᵃᵇᵈᵉᵍᵏᵐᵒᵖᵗᵘᵛᵝᵞᵟᵠᵡᵢᵣᵤᵥᵦᵧᵨᵩᵪᶜᶠᶥᶦᶫᶰᶸᶻᶿ′-‷⁗⁰ⁱ⁴-₎ₐ-ₜⱼⱽꜛꜜꜝ]*/;

// Infix operators except `^`, which binds tighter than juxtaposition, and those that are also prefix operators
const infixOperators = $ => [
  $._pair_operator,
  $._arrow_operator,
  $._comparison_operator,
  $._in_operator,
  $._pipe_left_operator,
  $._pipe_right_operator,
  $._ellipsis_operator,
  $._plus_operator,
  $._times_operator,
  $._rational_operator,
  $._bitshift_operator,
];

/*
 * Follow sets
 *
 * Parse states can only be merged if the same tokens are valid in them. What may follow an
 * expression depends on the context (`)`, `end`, a newline, ...), so each context would get its own
 * copy of most of the parse table.
 *
 * To avoid that, every expression may be followed by all of these tokens, as far as the grammar is
 * concerned. This is done by the `*_follow` rules, which never match, since they end in a token
 * that the scanner never returns. Only the scanner knows the context, see `src/scanner.c`.
 *
 * These rules still show up in `node-types.json`, so where they need a visible name, it must be one
 * of a node that can have the same children anyway.
 *
 * If the number of states goes up a lot after a change, the reason is probably an expression, a
 * bracket, or an identifier in a new context where fewer tokens are valid.
 */

// Tokens after any expression
const expressionFollow = $ => [
  $._newline,
  $._semicolon,
  $._separator,
  $._close,
  $._end,
  $._ternary_colon,
  $._macro_end,
  $._juxtapose,
  $._immediate_string_start,
  $._immediate_command_start,
  'else',
  'elseif',
  'catch',
  'finally',
  $._generator_start,
  'if',
];

// Tokens after an operand
const operandFollow = $ => [
  ...expressionFollow($),
  ...infixOperators($),
  $._assignment_operator,
  $._lazy_or_operator,
  $._lazy_and_operator,
  $._ampersand_operator,
  $._tilde_operator,
  $._unary_plus_operator,
  alias('in', $.operator),
  alias('isa', $.operator),
  'where',
  alias('=', $.operator),
  '::',
  '?',
  '...',
];

// Tokens after a name in an import or export list
const nameFollow = $ => [
  ...operandFollow($),
  $._power_operator,
  $._type_order_operator,
  $._lparen,
  $._lbracket,
  $._lbrace,
  '->',
  token.immediate('\''),
];

export default grammar({
  name: 'julia',

  word: $ => $._word_identifier,

  // An expression is incomplete before these. `end` depends on the context, so it's handled by the scanner.
  reserved: {
    global: _ => ['else', 'elseif', 'catch', 'finally'],
    none: _ => [],
  },

  inline: $ => [
    $._line_end,
    $._terminator,
    $._statement_form,
    $._tuple_form,
    $._item,
  ],

  externals: $ => [
    // Real tokens. The scanner tracks brackets, so it can tell what newlines mean.
    $._newline,
    $._lparen,
    $._lbracket,
    $._lbrace,
    $._close,
    $._end,
    $._ternary_colon,
    $._quote_colon,
    // Zero-width tokens
    $._separator,
    $._block_start,
    $._signature_start,
    $._ternary_start,
    $._generator_start,
    $._macro_start,
    $._macro_end,
    $._juxtapose,
    $._operator_value,
    $._immediate_string_start,
    $._immediate_command_start,
    $._immediate_suffix,
    // Contents
    $._block_comment_rest,
    $._content_cmd_1,
    $._content_cmd_1_raw,
    $._content_cmd_3,
    $._content_cmd_3_raw,
    $._content_str_1,
    $._content_str_1_raw,
    $._content_str_3,
    $._content_str_3_raw,
    $._end_cmd,
    $._end_str,
    // Never produced
    $._never,
  ],

  conflicts: $ => [],

  supertypes: $ => [
    $._expression,
    $._statement,
    $._definition,
  ],

  extras: $ => [
    /[\s\u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]/,
    $.line_comment,
    $.block_comment,
  ],

  rules: {
    source_file: $ => optional(seq(
      sep1($._terminator, $._statement_form),
      optional($._terminator),
    )),

    block: $ => seq(
      sep1($._terminator, $._statement_form),
      optional($._terminator),
    ),

    // Clauses may follow any block, as far as the grammar is concerned
    _block: $ => choice(
      $.block,
      $._block_follow,
    ),

    _block_follow: $ => followedBy($, $.block, $._end, $._close, 'else', 'elseif', 'catch', 'finally'),

    // Expressions, and what is only possible outside of brackets: `a, b` and `a, b = c, d`
    _statement_form: $ => choice(
      $._expression,
      $._tuple_form,
    ),

    _tuple_form: $ => choice(
      $.open_tuple,
      alias($._open_assignment, $.assignment),
    ),

    open_tuple: $ => prec(PREC.tuple, $._tuple_elements),

    _tuple_elements: $ => prec(PREC.tuple, seq(
      choice($._expression, $._tuple_elements),
      ',',
      $._expression,
    )),

    // Only on the left of an assignment: `a, = f()`
    _trailing_tuple: $ => seq(choice($._expression, $._tuple_elements), ','),

    _open_assignment: $ => prec.right(PREC.assign, choice(
      seq($._expression, alias('=', $.operator), $._tuple_form),
      seq(
        choice($.open_tuple, alias($._trailing_tuple, $.open_tuple)),
        alias('=', $.operator),
        $._statement_form,
      ),
    )),

    assignment: $ => prec.right(PREC.assign, seq(
      $._expression,
      alias('=', $.operator),
      $._expression,
    )),

    _expression_follow: $ => followedBy($, $._expression, ...expressionFollow($)),

    _primary_follow: $ => followedBy($, $._primary_expression, ...operandFollow($), ',', ':'),

    _expression: $ => choice(
      $._definition,
      $._statement,
      $._primary_expression,
      $._operation,
      $.assignment,
      $.compound_assignment_expression,
      $.macrocall_expression,
      $.arrow_function_expression,
      $.juxtaposition_expression,
      $.ternary_expression,
      $.operator,
      $.integer_literal,
      $.float_literal,
      alias($._expression_follow, $.splat_expression), // never matches, but needs a name
    ),

    // Where only primary expressions are possible, these are missing as well
    _primary_operand: $ => choice(
      $._primary_expression,
      alias($._operand_follow, $.parenthesized_expression),
    ),

    _operand_follow: $ => followedBy($, $._primary_expression, '->', $._power_operator, $._type_order_operator),

    _bound_operand: $ => choice(
      $._primary_expression,
      alias($._bound_follow, $.parenthesized_expression),
    ),

    _bound_follow: $ => followedBy($, $._primary_expression, '->', $._power_operator),

    _factor_operand: $ => choice(
      $._primary_expression,
      alias($._factor_follow, $.parenthesized_expression),
    ),

    _factor_follow: $ => followedBy($, $._primary_expression, '->', $._type_order_operator),

    // Definitions

    _definition: $ => choice(
      $.module_definition,
      $.abstract_definition,
      $.primitive_definition,
      $.struct_definition,
      $.function_definition,
      $.macro_definition,
    ),

    // The rest of a block after its header
    _body: $ => seq($._terminator, optional($._block)),

    module_definition: $ => seq(
      choice('module', 'baremodule'),
      $._block_start,
      field('name', $._primary_operand),
      optional($._body),
      alias($._end, 'end'),
    ),

    type_head: $ => prec(PREC.stmt, $._expression),

    abstract_definition: $ => seq(
      'abstract',
      'type',
      $._block_start,
      $.type_head,
      optional($._terminator),
      alias($._end, 'end'),
    ),

    primitive_definition: $ => seq(
      'primitive',
      'type',
      $._block_start,
      $.type_head,
      $._separator,
      $._expression,
      optional($._terminator),
      alias($._end, 'end'),
    ),

    struct_definition: $ => seq(
      optional('mutable'),
      'struct',
      $._block_start,
      $.type_head,
      optional($._body),
      alias($._end, 'end'),
    ),

    signature: $ => choice(
      prec(PREC.stmt, $._expression),
      prec(1, alias($.tuple_expression, $.argument_list)), // anonymous function
      prec(1, alias($.parenthesized_expression, $.argument_list)),
      $._typed_signature,
    ),

    _typed_signature: $ => choice(
      alias($._typed_call, $.typed_expression),
      alias($._where_typed_call, $.where_expression),
    ),

    _typed_call: $ => prec(PREC.dot, seq(
      prec(PREC.dot, $.call_expression),
      '::',
      $._primary_operand,
    )),

    _where_typed_call: $ => seq($._typed_signature, 'where', $._type_parameters),

    function_definition: $ => seq(
      'function',
      $._signature_start,
      $.signature,
      optional($._body),
      alias($._end, 'end'),
    ),

    macro_definition: $ => seq(
      'macro',
      $._signature_start,
      $.signature,
      optional($._body),
      alias($._end, 'end'),
    ),

    // Statements

    _statement: $ => choice(
      // block statements:
      $.compound_statement,
      $.quote_statement,
      $.let_statement,
      $.if_statement,
      $.try_statement,
      $.for_statement,
      $.while_statement,
      // simple statements:
      $.break_statement,
      $.continue_statement,
      $.return_statement,
      $.const_statement,
      $.global_statement,
      $.local_statement,
      $.export_statement,
      $.import_statement,
      $.public_statement,
      $.using_statement,
    ),

    compound_statement: $ => seq(
      'begin',
      $._block_start,
      optional($._semicolon),
      optional($._block),
      alias($._end, 'end'),
    ),

    quote_statement: $ => seq(
      'quote',
      $._block_start,
      optional($._semicolon),
      optional($._block),
      alias($._end, 'end'),
    ),

    let_statement: $ => seq(
      'let',
      $._block_start,
      sep(',', $._expression),
      optional($._body),
      alias($._end, 'end'),
    ),

    if_statement: $ => seq(
      'if',
      $._block_start,
      field('condition', $._expression),
      optional($._body),
      field('alternative', repeat($.elseif_clause)),
      field('alternative', optional($.else_clause)),
      alias($._end, 'end'),
    ),

    elseif_clause: $ => seq(
      'elseif',
      field('condition', $._expression),
      optional($._body),
    ),

    else_clause: $ => seq(
      'else',
      optional($._semicolon),
      optional($._block),
    ),

    try_statement: $ => seq(
      'try',
      $._block_start,
      optional($._semicolon),
      optional($._block),
      repeat(choice($.catch_clause, $.else_clause, $.finally_clause)),
      alias($._end, 'end'),
    ),

    // `catch e` needs no separator, since what follows `catch` on the same line is always the variable: a name,
    // `$e`, `var"e"`, or `(e)`. Other operands are not valid, but they don't affect the code around them this way.
    catch_clause: $ => seq(
      'catch',
      choice(
        seq($._primary_operand, optional($._body)),
        optional(seq($._line_end, optional($._block))),
      ),
    ),

    finally_clause: $ => seq(
      'finally',
      optional($._semicolon),
      optional($._block),
    ),

    for_statement: $ => seq(
      'for',
      $._block_start,
      sep1(',', $.for_binding),
      optional($._body),
      alias($._end, 'end'),
    ),

    while_statement: $ => seq(
      'while',
      $._block_start,
      field('condition', $._expression),
      optional($._body),
      alias($._end, 'end'),
    ),

    break_statement: _ => 'break',

    continue_statement: _ => 'continue',

    return_statement: $ => prec.right(PREC.stmt, seq(
      'return',
      optional(seq(optional($._separator), $._statement_form)),
    )),

    const_statement: $ => prec.right(PREC.stmt, seq('const', $._statement_form)),

    global_statement: $ => prec.right(PREC.stmt, seq('global', $._statement_form)),

    local_statement: $ => prec.right(PREC.stmt, seq('local', $._statement_form)),

    import_alias: $ => seq($._importable, 'as', $._exportable),

    import_path: $ => seq(
      token(repeat1('.')),
      choice(
        $.identifier,
        $.interpolation_expression,
        $._scoped_identifier,
        $.macro_identifier,
        $._scoped_macro,
      ),
    ),

    _exportable: $ => choice(
      $.identifier,
      $.macro_identifier,
      alias($._any_operator, $.operator),
      $.interpolation_expression,
      $.prefixed_string_literal, // var"..."
      parenthesize($, $._exportable),
      $._exportable_follow,
    ),

    _exportable_follow: $ => followedBy($, $._exportable, ...nameFollow($)),

    _importable: $ => choice(
      $._exportable,
      alias($._scoped_identifier, $.import_path),
      alias($._scoped_macro, $.import_path),
      alias($._scoped_operator, $.import_path),
      $.import_path,
      $._import_follow,
    ),

    _import_follow: $ => followedBy($, $.import_path, ...nameFollow($)),

    _scoped_operator: $ => prec(1, seq(
      choice($.identifier, $._scoped_identifier),
      // The dot is part of the operator
      alias(
        choice(...infixOperators($), $._power_operator, $._prefix_operator, $._type_order_operator),
        $.operator,
      ),
    )),

    _scoped_macro: $ => seq(
      choice($.identifier, $._scoped_identifier),
      token.immediate('.'),
      $.macro_identifier,
    ),

    _import_list: $ => prec.right(sep1(',', choice(
      $._importable,
      $.import_alias,
    ))),

    selected_import: $ => seq(
      $._importable,
      ':',
      $._import_list,
    ),

    export_statement: $ => seq('export', prec.right(sep1(',', $._exportable))),

    public_statement: $ => seq('public', prec.right(sep1(',', $._exportable))),

    import_statement: $ => seq('import', choice($._import_list, $.selected_import)),

    using_statement: $ => seq('using', choice($._import_list, $.selected_import)),

    // Primary expressions can be called, indexed, accessed, and type parametrized.
    _primary_expression: $ => choice(
      $.identifier,
      $.boolean_literal,
      $.curly_expression, // Only valid in macros
      $.parenthesized_expression,
      $.tuple_expression,
      $._array,
      $._string,
      $.adjoint_expression,
      $.broadcast_call_expression,
      $.call_expression,
      alias($._closed_macrocall_expression, $.macrocall_expression),
      $.parametrized_type_expression,
      $.field_expression,
      $.index_expression,
      $.interpolation_expression,
      $.quote_expression,
      alias('begin', $.identifier), // in indices
      alias($._primary_follow, $.parenthesized_expression),
    ),

    _array: $ => choice(
      $.comprehension_expression,
      $.matrix_expression,
      $.vector_expression,
    ),

    _generator_clauses: $ => seq(
      $._generator_start,
      $.for_clause,
      repeat(choice(seq($._generator_start, $.for_clause), $.if_clause)),
    ),

    comprehension_expression: $ => seq(
      alias($._lbracket, '['),
      $._expression,
      $._generator_clauses,
      alias($._close, ']'),
    ),

    generator: $ => seq($._expression, $._generator_clauses),

    if_clause: $ => seq('if', $._expression),

    for_clause: $ => prec.right(seq('for', sep1(',', $.for_binding))),

    // These also look like comparisons and assignments
    for_binding: $ => prec(PREC.binding, seq(
      optional('outer'),
      $._expression,
      alias(choice('in', '=', $._in_operator), $.operator),
      $._expression,
    )),

    // `[a]` is a vector, so a matrix needs a separator
    matrix_expression: $ => seq(
      alias($._lbracket, '['),
      choice(
        $._semicolon, // `[;;]`
        alias($._wide_row, $.matrix_row),
        seq(
          choice(alias($._wide_row, $.matrix_row), alias($._expression, $.matrix_row)),
          $._row_end,
          optional(seq(sep1($._row_end, $.matrix_row), optional($._row_end))),
        ),
      ),
      alias($._close, ']'),
    ),

    _row_end: $ => choice(seq($._newline, optional($._semicolon)), $._semicolon),

    _wide_row: $ => seq($._expression, repeat1(seq($._separator, $._expression))),

    matrix_row: $ => sep1($._separator, $._expression),

    vector_expression: $ => seq(
      alias($._lbracket, '['),
      sep(',', $._expression),
      optional(','),
      alias($._close, ']'),
    ),

    _item: $ => choice($._expression, $.generator),

    _paren_block: $ => seq(sep1($._semicolon, $._item), optional($._semicolon)),

    _item_list: $ => seq(
      sep1(choice(',', $._semicolon, seq(',', $._semicolon)), $._item),
      optional(choice(',', $._semicolon)),
    ),

    parenthesized_expression: $ => parenthesize($, $._paren_block),

    tuple_expression: $ => parenthesize($, optional(choice(
      $._semicolon,
      seq($._semicolon, $._item_list),
      seq($._paren_block, ',', optional($._semicolon), optional($._item_list)),
    ))),

    argument_list: $ => parenthesize($,
      optional($._semicolon),
      optional(choice($._item_list, ',')),
    ),

    curly_expression: $ => seq(
      alias($._lbrace, '{'),
      sep(',', $._expression),
      optional(','),
      alias($._close, '}'),
    ),

    adjoint_expression: $ => seq(
      $._primary_expression,
      token.immediate('\''),
    ),

    field_expression: $ => prec(PREC.dot, seq(
      field('value', $._primary_expression),
      token.immediate('.'),
      choice(
        alias($._field_name, $.identifier),
        $.interpolation_expression,
        $.quote_expression,
        $._string,
      ),
    )),

    index_expression: $ => seq($._primary_expression, $._array),

    parametrized_type_expression: $ => seq(
      choice($._primary_expression, $.operator),
      $.curly_expression,
    ),

    call_expression: $ => prec.right(choice(
      seq(
        choice($._primary_expression, $.operator),
        $.argument_list,
        optional($.do_clause),
      ),
      // `-(a, b)` is a call, but `-(a)` is a unary operation
      prec(1, seq(
        alias(choice($._prefix_operator, $._type_order_operator), $.operator),
        alias(choice($.tuple_expression, $._splat_argument), $.argument_list),
        optional($.do_clause),
      )),
    )),

    _splat_argument: $ => prec(1, parenthesize($, $.splat_expression)),

    broadcast_call_expression: $ => prec.right(seq(
      $._primary_expression,
      token.immediate('.'),
      $.argument_list,
      optional($.do_clause),
    )),

    // Any keyword is allowed here (`x.else`). The precedence prefers prefixed strings (`A.r"x"`).
    _field_name: $ => prec(-1, reserved('none', $._word_identifier)),

    _qualified_macro_identifier: $ => seq(
      $._primary_expression,
      token.immediate('.'),
      $.macro_identifier,
    ),

    _macro_head: $ => choice(
      alias($._qualified_macro_identifier, $.field_expression),
      $.macro_identifier,
    ),

    _closed_macrocall_expression: $ => prec.right(seq(
      $._macro_head,
      choice(
        $.curly_expression,
        $._array,
        seq($.argument_list, optional($.do_clause)),
      ),
    )),

    macrocall_expression: $ => prec(PREC.macro_arg, seq(
      $._macro_head,
      optional(seq($._macro_start, $.macro_argument_list, $._macro_end)),
    )),

    macro_argument_list: $ => sep1($._separator, $._statement_form),

    do_clause: $ => seq(
      'do',
      $._block_start,
      sep(',', $._expression),
      optional($._body),
      alias($._end, 'end'),
    ),

    interpolation_expression: $ => prec.right(PREC.prefix, seq(
      '$',
      choice(
        $.integer_literal,
        $.float_literal,
        $.identifier,
        $.curly_expression,
        $.parenthesized_expression,
        $.tuple_expression,
        $._array,
        $._string,
        $.interpolation_expression,
      ),
    )),

    quote_expression: $ => prec.right(PREC.prefix, seq(
      alias($._quote_colon, ':'),
      choice(
        $.integer_literal,
        $.float_literal,
        $._string,
        $.identifier,
        $.boolean_literal,
        alias($._any_operator, $.operator),
        $.curly_expression,
        $.interpolation_expression,
        alias($._quoted_macrocall, $.macrocall_expression),
        $._array,
        $.parenthesized_expression,
        $.tuple_expression,
        // Syntactic operators in parentheses
        parenthesize($, alias(
          choice(
            '::', '=',
            $._assignment_operator,
            $._lazy_or_operator,
            $._lazy_and_operator,
            $._syntactic_operator,
          ),
          $.operator,
        )),
        // Syntactic operators without parentheses
        alias(
          choice(
            '=',
            $._assignment_operator,
            $._lazy_or_operator,
            $._lazy_and_operator,
            $._syntactic_operator,
          ),
          $.operator,
        ),
        alias(token.immediate(KEYWORDS), $.identifier),
      ),
    )),

    _quoted_macrocall: $ => prec.right(PREC.dot, seq(
      $.macro_identifier,
      optional(choice(
        $.argument_list,
        seq($._macro_start, $.macro_argument_list, $._macro_end),
      )),
    )),

    // Operations

    _operation: $ => choice(
      $.unary_expression,
      $.binary_expression,
      $.range_expression,
      $.splat_expression,
      $.typed_expression,
      $.unary_typed_expression,
      $.where_expression,
    ),

    binary_expression: $ => {
      const table = [
        [prec.right, PREC.pair, $._pair_operator],
        [prec.right, PREC.arrow, $._arrow_operator],
        [prec.right, PREC.lazy_or, $._lazy_or_operator],
        [prec.right, PREC.lazy_and, $._lazy_and_operator],
        [prec.left, PREC.comparison, choice(
          'in',
          'isa',
          $._in_operator,
          $._comparison_operator,
          $._type_order_operator,
        )],
        [prec.right, PREC.pipe_left, $._pipe_left_operator],
        [prec.left, PREC.pipe_right, $._pipe_right_operator],
        [prec.left, PREC.colon, $._ellipsis_operator],
        [prec.left, PREC.plus, choice($._unary_plus_operator, $._plus_operator)],
        [prec.left, PREC.times, choice($._times_operator, $._ampersand_operator)],
        [prec.left, PREC.rational, $._rational_operator],
        [prec.left, PREC.bitshift, $._bitshift_operator],
        [prec.right, PREC.power, $._power_operator],
      ];

      return choice(...table.map(([fn, prec, op]) => fn(prec, seq(
        $._expression,
        alias(op, $.operator),
        $._expression,
      ))));
    },

    // Without the marker from the scanner, these are always prefix operators
    _prefix_operator: $ => choice(
      $._ampersand_operator,
      $._tilde_operator,
      $._unary_operator,
      $._unary_plus_operator,
    ),

    unary_expression: $ => choice(
      prec.right(PREC.prefix, seq(
        alias($._prefix_operator, $.operator),
        $._expression,
      )),
      prec.right(PREC.subtype, seq(
        alias($._type_order_operator, $.operator), // `<:T where T`
        $._expression,
      )),
    ),

    range_expression: $ => prec.left(PREC.colon, seq(
      $._expression,
      ':',
      $._expression,
    )),

    splat_expression: $ => prec(PREC.colon, seq($._expression, '...')),

    ternary_expression: $ => prec.right(PREC.conditional, seq(
      $._expression,
      '?',
      $._ternary_start,
      $._expression,
      choice(
        seq(
          alias($._ternary_colon, ':'),
          prec(PREC.stmt, $._expression), // extends as far as possible
        ),
        $._close, // incomplete, see `src/scanner.c`
      ),
    )),

    typed_expression: $ => prec(PREC.decl, seq(
      $._expression,
      '::',
      $._type,
    )),

    unary_typed_expression: $ => prec.right(PREC.prefix, seq(
      '::',
      $._type,
    )),

    arrow_function_expression: $ => prec.right(PREC.afunc, seq(
      choice(
        $._primary_expression,
        alias($.tuple_expression, $.argument_list),
        alias($.parenthesized_expression, $.argument_list),
        $.typed_expression,
        $.unary_typed_expression,
      ),
      '->',
      prec(PREC.stmt, $._expression), // extends as far as possible
    )),

    juxtaposition_expression: $ => prec.left(PREC.juxt, seq(
      choice(
        $.integer_literal,
        $.float_literal,
        $.adjoint_expression,
        $.parenthesized_expression,
        $.call_expression,
        $.index_expression,
        $.juxtaposition_expression,
      ),
      $._juxtapose,
      choice(
        $._factor_operand,
        $.unary_expression, // `2√x`
        alias($._power_expression, $.binary_expression), // `2x^2`
      ),
    )),

    _power_expression: $ => prec.right(PREC.power, seq(
      $._primary_expression,
      alias($._power_operator, $.operator),
      $._expression,
    )),

    compound_assignment_expression: $ => prec.right(PREC.assign, seq(
      $._expression,
      alias(choice($._assignment_operator, $._tilde_operator), $.operator),
      $._expression,
    )),

    where_expression: $ => prec.left(PREC.where, seq(
      $._expression,
      'where',
      $._type_parameters,
    )),

    _type_parameters: $ => choice(
      prec(1, $.curly_expression),
      $._bound_operand,
      alias($._type_bounds, $.binary_expression),
    ),

    _type_bounds: $ => prec.right(PREC.dot, seq(
      $._primary_expression,
      alias($._type_order_operator, $.operator),
      choice($._bound_operand, alias($._type_bounds, $.binary_expression)),
    )),

    // In `x::T where S`, the parameter belongs to the type, except in signatures
    _type: $ => choice(
      $._primary_operand,
      alias($._where_type, $.where_expression),
    ),

    _where_type: $ => prec.left(PREC.dot, seq(
      $._type,
      'where',
      $._type_parameters,
    )),

    // Tokens

    macro_identifier: $ => seq('@', $._macro_name),

    // These don't share rules with expressions, since different tokens may follow
    _macro_name: $ => choice(
      alias($._macro_word, $.identifier),
      alias(choice($._any_operator, $._syntactic_operator), $.operator),
      alias($._interpolated_name, $.interpolation_expression),
      alias($._scoped_macro_name, $.field_expression),
    ),

    _macro_word: $ => reserved('none', $._word_identifier),

    _scoped_macro_name: $ => prec(1, seq(
      choice(
        alias($._macro_word, $.identifier),
        alias($._scoped_macro_name, $.field_expression),
      ),
      token.immediate('.'),
      choice(
        alias($._macro_word, $.identifier),
        alias($._interpolated_name, $.interpolation_expression),
      ),
    )),

    _interpolated_name: $ => seq('$', alias($._macro_word, $.identifier)),

    _scoped_identifier: $ => seq(
      choice($.identifier, $.interpolation_expression, $._scoped_identifier),
      token.immediate('.'),
      choice($.identifier, $.interpolation_expression),
    ),

    _word_identifier: _ => {
      const nonIdentifierCharacters = [
        '#',
        '$',
        ',',
        ':',
        ';',
        '@',
        '~',
        '∈',
        '(', ')',
        '{', '}',
        ...Object.values(OPERATORS),
      ].join(' ')
        .trim()
        .replace(/!/g, '')
        .replace(/-/g, '')
        .replace(/\\/g, '\\\\')
        .replace(/\s+/g, '');

      // Some symbols in Sm and So unicode categories that are identifiers
      const validMathSymbols = '°■-▶▸-◿∞⊤⊥∀-∇∎-∑∫-∳';

      // Some operators are also part of the Emoji capture group and have to be
      // excluded as identifiers.
      const emojiOperators = '↔↩↪'

      const start = `[_\\p{XID_Start}${validMathSymbols}\\p{Emoji}&&[^0-9#*${emojiOperators}]]`;
      const rest = `[^"'\`\\s\\.\\-\\[\\]${nonIdentifierCharacters}]*`;
      return new RegExp(start + rest);
    },

    identifier: $ => $._word_identifier,

    // Literals

    boolean_literal: _ => choice('true', 'false'),

    integer_literal: _ => choice(
      token(seq('0b', numeral('01'))),
      token(seq('0o', numeral('0-7'))),
      token(seq('0x', numeral('0-9a-fA-F'))),
      numeral('0-9'),
    ),

    float_literal: _ => {
      const dec = numeral('0-9');
      const hex = numeral('0-9a-fA-F');
      const exponent = /[eEf][+-]?\d+/;
      const hex_exponent = /[pP][+-]?\d+/;

      const leading_period = token(seq(
        '.',
        dec,
        optional(exponent),
      ));

      // This has to be split into two tokens to avoid conflicts with ellipsis
      const trailing_period = seq(
        dec,
        token.immediate(seq(
          '.',
          optional(dec),
          optional(exponent),
        )),
      );

      const just_exponent = token(seq(dec, exponent));

      const hex_float = token(seq(
        choice(
          seq('0x', hex, optional('.'), optional(hex)),
          seq('0x.', hex),
        ),
        hex_exponent,
      ));

      return choice(leading_period, trailing_period, just_exponent, hex_float);
    },

    _string: $ => choice(
      $.character_literal,
      $.string_literal,
      $.command_literal,
      $.prefixed_string_literal,
      $.prefixed_command_literal,
    ),

    escape_sequence: _ => ESCAPE_SEQUENCE,

    character_literal: _ => token(seq(
      '\'',
      choice(
        /[^'\\]/,
        '\'',
        ESCAPE_SEQUENCE,
      ),
      '\'',
    )),

    _delimiter_str_1: _ => '"',
    _delimiter_str_3: _ => '"""',
    _delimiter_cmd_1: _ => '`',
    _delimiter_cmd_3: _ => '```',

    string_literal: $ => choice(
      seq(
        $._delimiter_str_1,
        repeat(choice(alias($._content_str_1, $.content), $.string_interpolation, $.escape_sequence)),
        $._end_str,
      ),
      seq(
        $._delimiter_str_3,
        repeat(choice(alias($._content_str_3, $.content), $.string_interpolation, $.escape_sequence)),
        $._end_str,
      ),
    ),

    command_literal: $ => choice(
      seq(
        $._delimiter_cmd_1,
        repeat(choice(alias($._content_cmd_1, $.content), $.string_interpolation, $.escape_sequence)),
        $._end_cmd,
      ),
      seq(
        $._delimiter_cmd_3,
        repeat(choice(alias($._content_cmd_3, $.content), $.string_interpolation, $.escape_sequence)),
        $._end_cmd,
      ),
    ),

    prefixed_string_literal: $ => prec.left(100, seq(
      field('prefix', $.identifier),
      $._immediate_string_start,
      choice(
        seq(
          $._delimiter_str_1,
          repeat(choice(alias($._content_str_1_raw, $.content), $.escape_sequence)),
          $._end_str,
        ),
        seq(
          $._delimiter_str_3,
          repeat(choice(alias($._content_str_3_raw, $.content), $.escape_sequence)),
          $._end_str,
        ),
      ),
      optional(field('suffix', alias($._immediate_suffix, $.identifier))),
    )),

    prefixed_command_literal: $ => prec.left(100, seq(
      field('prefix', $.identifier),
      $._immediate_command_start,
      choice(
        seq(
          $._delimiter_cmd_1,
          repeat(choice(alias($._content_cmd_1_raw, $.content), $.escape_sequence)),
          $._end_cmd,
        ),
        seq(
          $._delimiter_cmd_3,
          repeat(choice(alias($._content_cmd_3_raw, $.content), $.escape_sequence)),
          $._end_cmd,
        ),
      ),
      optional(field('suffix', alias($._immediate_suffix, $.identifier))),
    )),

    string_interpolation: $ => seq(
      '$',
      choice(
        alias($._interpolated_word, $.identifier),
        parenthesize($, $._expression),
      ),
    ),

    _interpolated_word: $ => $._word_identifier,

    // Syntactic operators (&&, +=, etc) cannot be used as values.
    operator: $ => choice(
      $._infix_operator,
      seq($._operator_value, choice($._prefix_operator, $._type_order_operator)),
    ),

    _any_operator: $ => choice($._infix_operator, $._prefix_operator, $._type_order_operator),

    _infix_operator: $ => choice(':', $._power_operator, ...infixOperators($)),

    _assignment_operator: _ => choice(':=', '$=', '.=', addDot(OPERATORS.assignment)),

    _pair_operator: _ => addDot('=>'),

    _arrow_operator: _ => addDot(OPERATORS.arrow),

    _lazy_or_operator: _ => addDot('||'),

    _lazy_and_operator: _ => addDot('&&'),

    _in_operator: _ => addDot('∈'),

    _comparison_operator: _ => addDot(OPERATORS.comparison),

    _pipe_right_operator: _ => addDot('|>'),

    _pipe_left_operator: _ => addDot('<|'),

    _ellipsis_operator: _ => token(choice('..', addDot(OPERATORS.ellipsis))),

    _plus_operator: _ => addDot(OPERATORS.plus),

    _times_operator: _ => addDot(OPERATORS.times),

    _rational_operator: _ => addDot('//'),

    _bitshift_operator: _ => addDot(OPERATORS.bitshift),

    _power_operator: _ => addDot(OPERATORS.power),

    _tilde_operator: _ => addDot('~'), // unary or assignment

    _ampersand_operator: _ => addDot('&'), // unary or times

    _type_order_operator: _ => addDot('<: >:'), // unary or comparison

    _unary_operator: _ => addDot(OPERATORS.unary),

    _unary_plus_operator: _ => addDot(OPERATORS.unary_plus),

    _syntactic_operator: _ => choice('$', '.', '...', '->', '?'),

    _semicolon: _ => seq(';', repeat(token.immediate(';'))),

    _line_end: $ => choice(
      seq($._newline, optional($._semicolon)),
      $._semicolon,
    ),

    _terminator: $ => choice(
      $._line_end,
      seq($._separator, optional($._semicolon)), // `if a b end`, and docstrings on the same line
    ),

    block_comment: $ => seq(/#=/, $._block_comment_rest),

    // FIXME: This is currently a seq to avoid conflicts with block_comment
    line_comment: _ => seq(/#/, /.*/),
  },
});

/**
 *
 * @param {RuleOrLiteral} separator
 * @param {RuleOrLiteral} rule
 */
function sep(separator, rule) {
  return optional(sep1(separator, rule));
}

/**
 *
 * @param {RuleOrLiteral} separator
 * @param {RuleOrLiteral} rule
 */
function sep1(separator, rule) {
  return seq(rule, repeat(seq(separator, rule)));
}

/**
 *
 * @param {string} operatorString
 */
function addDot(operatorString) {
  const operators = operatorString.trim().split(/\s+/);
  return token(seq(optional('.'), operators.length > 1 ? choice(...operators) : operators[0], OPERATOR_SUFFIX));
}

/**
 * @param {string} range
 */
function numeral(range) {
  return RegExp(`[${range}]([${range}]|_[${range}])*`);
}

/**
 * Makes the tokens valid after the rule, without ever matching. See "Follow sets" above.
 *
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} rule
 * @param {RuleOrLiteral[]} tokens
 */
function followedBy($, rule, ...tokens) {
  // With only one of these, error recovery could complete the rule by inserting a missing token
  return prec(PREC.follow, seq(rule, choice(...tokens), $._never, $._never));
}

/**
 *
 * @param {...any} rules
 */
function parenthesize($, ...rules) {
  return seq(alias($._lparen, '('), ...rules, alias($._close, ')'));
}
