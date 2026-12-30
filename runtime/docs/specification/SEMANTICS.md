# VAY execution semantics

The parser, binary reader and model-token reader all validate their result through [language.mjs](../../src/language.mjs). Registry entries define opcode IDs, operand types, capabilities and register results. Structure checks track functions, UI groups and stack depth. A register operand points to an earlier declaration of the matching type.

The interpreter uses integer VM functions for `Fn` bodies. Safe-integer bounds apply to operands and results, and each invocation consumes a bounded instruction budget. Division and remainder by zero return execution errors. The model-token decoder uses a state-dependent mask. The source validator still applies semantic checks to complete programs, including text constraints such as link destinations and board definitions.

Strict verification covers declared obligations with proven cases or approved runtime guards. It is separate from application tests and the use of target-specific APIs. For a full report use `node cli.mjs verify examples/abnama.vay --policy strict`. See [verification.mjs](../../src/verification.mjs) and the [grammar](../../spec/grammar.md).
