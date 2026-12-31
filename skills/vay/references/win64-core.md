# VAY Win64 compiler checks

Use the compiler rebuilt by native/direct/build.ps1. Older installations may lack diagnose.
Run vay.exe diagnose app.vay and parse its single JSON object. Stop on nonzero exit.
Use the zero-based UTF-8 byte offset to locate errors. Lines and Unicode scalar columns start at one.
The rows array maps generated form rows to source instruction offsets. A counter expands to four rows.
A successful check does not verify the linker, assets at runtime, or interactions.

For an arithmetic fixture use @A.N{7}N{2}N{0}V{2}C{0,1,2,3}.
The last operand selects add, subtract, multiply or divide as 0 through 3.
Build to a fresh path with vay.exe build app.vay app.exe. Run app.exe --smoke on trusted fixtures.
Expect 3.5 for this example. Compare against build-c for suspected code generation errors.
Scene and Canvas use their own backends. Never infer web, binary or model-token support from native acceptance.
