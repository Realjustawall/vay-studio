# VAY Perfect numeric forms preview

Extract preview.zip into a new directory. Use Python with Pillow installed and start the MCP stdio server with python ultimate.py --mcp. The optional vay_form_info tool accepts inline source only, up to 64 KiB. For example, pass {"source":"@A.Form{total=price*quantity}"}. It returns slots and zero-based event rows with byte offsets. This preview includes the form tool. The documentation lookup needs the full existing Studio knowledge bundle.

For an existing installation place vay-form.exe beside the updated ultimate.py. Keep the existing vay.exe for other tools. Only the exact compiler hash in ultimate.py enables form inspection. Check the supplied hashes before use. Run python native/test_form_mcp.py path/to/vay-form.exe from the repository. The test passed for tool discovery, a valid expression, an untrusted binary and rejected sources on Windows x64. No graphical debugger or general language server is included here.
