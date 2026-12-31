# Studio web and data workflows

For a standalone .html or .htm page, preserve relative references. Keep JavaScript in .js or .mjs and styles in .css when the project uses separate files. The browser preview is sandboxed. Do not rely on desktop privileges or Node APIs there. Use the HTML entry for a combined preview. CommonJS files are editable, but require a bundler or Node to run CommonJS-specific code.

For .vayb, locate the source before proposing edits. The binary view is read-only. For .vayc, .vays, .vaya, .vaylib and .vayjslib, check the owning .vay program. Use the original extension and exact import spelling. Verify with node cli.mjs check app.vay --policy strict.

For VAY-DB use the host adapter. For example, await usingDatabase('vaydb',{directory:'./store',readOnly:true},db=>db.query('SELECT tag AS label,body AS value FROM records WHERE id=?',[42])). Import usingDatabase from the VAY host's src/database.mjs. Bind data, keep SQL trusted, and never put credentials in the client. For UI snapshots use dashboard(rows) and validate its generated VAY. An exported snapshot does not poll the store.

The MCP tools vay_context, vay_list_references, vay_read_reference and vay_opcode provide local references. Do not invent tool outputs. Ask before sharing source or executing a proposed action.
