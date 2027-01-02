//! The WASM projection of the ceradoc-rs engine: compiled to wasm32,
//! exposing the parse/transform surface to JS through wasm-bindgen. The
//! wire is JSON text — the typed TS wrapper parses it into the CoreModel shape.

    use wasm_bindgen::prelude::*;

    /// The sealed AsciiDoc artifact bundled into the wasm package; used
    /// when `initCeradoc()` is called without explicit artifact text.
    const DEFAULT_ADOC_ARTIFACT: &str =
        include_str!("../grammar/ceradoc-adoc.artifact.json");

    /// The sealed artifacts of the lanes that take no override: each lane
    /// parses through its own grammar, so its engine is built from its own
    /// artifact.
    const SELAGRAPH_ARTIFACT: &str =
        include_str!("../grammar/ceradoc-selagraph.artifact.json");
    const LATEX_ARTIFACT: &str = include_str!("../grammar/ceradoc-latex.artifact.json");
    const RST_ARTIFACT: &str = include_str!("../grammar/ceradoc-rst.artifact.json");
    const CHAM_ARTIFACT: &str = include_str!("../grammar/ceradoc-cham.artifact.json");

    /// Return the bundled sealed AsciiDoc artifact JSON text.
    #[wasm_bindgen(js_name = defaultArtifact)]
    pub fn default_artifact() -> String {
        DEFAULT_ADOC_ARTIFACT.replace("\r\n", "\n")
    }

    /// Parse `input` from the artifact's named entry and inflate
    /// through the embedded model-bindings table; returns the inflated
    /// tree as JSON text.
    #[wasm_bindgen(js_name = parse)]
    pub fn parse(artifact_json: &str, entry: &str, input: &str) -> Result<String, String> {
        let value = ceradoc_core::parse(artifact_json, entry, input)?;
        serde_json::to_string(&value).map_err(|e| e.to_string())
    }

    /// Parse AsciiDoc input to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = parseToCore)]
    pub fn parse_to_core(artifact_json: &str, input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(artifact_json)?;
        let value = engine.parse_to_core(input)?;
        serde_json::to_string(&value).map_err(|e| e.to_string())
    }

    /// Parse AsciiDoc input to CoreModel and serialize back to AsciiDoc.
    #[wasm_bindgen(js_name = toAdoc)]
    pub fn to_adoc(artifact_json: &str, input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(artifact_json)?;
        engine.to_adoc(input)
    }

    /// Serialize CoreModel hub JSON text to AsciiDoc text.
    #[wasm_bindgen(js_name = serializeCoreToAdoc)]
    pub fn serialize_core_to_adoc(artifact_json: &str, core_json: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(artifact_json)?;
        let core: serde_json::Value =
            serde_json::from_str(core_json).map_err(|e| format!("core json: {e}"))?;
        engine.serialize_core_to_adoc(&core)
    }

    /// AsciiDoc -> Markdown bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertAsciidocToMarkdown)]
    pub fn convert_asciidoc_to_markdown(
        artifact_json: &str,
        input: &str,
    ) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(artifact_json)?;
        engine.convert_asciidoc_to_markdown(input)
    }

    /// The raw capture tree as JSON text (the GrammarBackend surface).
    #[wasm_bindgen(js_name = parseShape)]
    pub fn parse_shape(artifact_json: &str, entry: &str, input: &str) -> Result<String, String> {
        let value = ceradoc_core::parse_shape(artifact_json, entry, input)?;
        serde_json::to_string(&value).map_err(|e| e.to_string())
    }

    fn parse_json(text: &str, what: &str) -> Result<serde_json::Value, String> {
        serde_json::from_str(text).map_err(|e| format!("{what} json: {e}"))
    }

    fn to_json(value: &serde_json::Value) -> Result<String, String> {
        serde_json::to_string(value).map_err(|e| e.to_string())
    }

    /// Parse Markdown input into the format-model JSON.
    #[wasm_bindgen(js_name = parseMarkdown)]
    pub fn parse_markdown(input: &str) -> Result<String, String> {
        to_json(&ceradoc_core::parse_markdown(input)?)
    }

    /// Parse Markdown input directly to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = parseMarkdownToCore)]
    pub fn parse_markdown_to_core(input: &str) -> Result<String, String> {
        let format_model = ceradoc_core::parse_markdown(input)?;
        to_json(&ceradoc_core::md_to_core(&format_model)?)
    }

    /// Transform a Markdown format-model JSON to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = markdownToCore)]
    pub fn markdown_to_core(format_model_json: &str) -> Result<String, String> {
        let format_model = parse_json(format_model_json, "markdown format model")?;
        to_json(&ceradoc_core::md_to_core(&format_model)?)
    }

    /// Transform a CoreModel hub JSON to the Markdown format-model JSON.
    #[wasm_bindgen(js_name = markdownFromCore)]
    pub fn markdown_from_core(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        to_json(&ceradoc_core::md_from_core(&core)?)
    }

    /// Serialize a Markdown format-model JSON to Markdown text.
    #[wasm_bindgen(js_name = serializeMarkdown)]
    pub fn serialize_markdown(format_model_json: &str) -> Result<String, String> {
        let format_model = parse_json(format_model_json, "markdown format model")?;
        ceradoc_core::serialize_md_model(&format_model)
    }

    /// Serialize a CoreModel hub JSON to Markdown text.
    #[wasm_bindgen(js_name = serializeCoreToMarkdown)]
    pub fn serialize_core_to_markdown(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        let format_model = ceradoc_core::md_from_core(&core)?;
        ceradoc_core::serialize_md_model(&format_model)
    }

    /// Serialize a CoreModel hub JSON to AsciiDoc text (artifact-free).
    #[wasm_bindgen(js_name = serializeCoreToAsciidoc)]
    pub fn serialize_core_to_asciidoc(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        ceradoc_core::adoc_serialize::adoc_to_adoc(&core)
    }

    /// Markdown -> AsciiDoc bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertMarkdownToAsciidoc)]
    pub fn convert_markdown_to_asciidoc(input: &str) -> Result<String, String> {
        let format_model = ceradoc_core::parse_markdown(input)?;
        let core = ceradoc_core::md_to_core(&format_model)?;
        ceradoc_core::adoc_serialize::adoc_to_adoc(&core)
    }

    /// Needs/provides view over CoreModel hub JSON text.
    #[wasm_bindgen(js_name = needsProvides)]
    pub fn needs_provides(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        to_json(&ceradoc_core::needs_provides(&core))
    }

    /// Needs/provides view over a single CoreModel node JSON subtree.
    #[wasm_bindgen(js_name = nodeNeedsProvides)]
    pub fn node_needs_provides(node_json: &str) -> Result<String, String> {
        let node = parse_json(node_json, "node")?;
        to_json(&ceradoc_core::node_needs_provides(&node))
    }

    // ---- Diff ----

    /// Semantic diff (#50, ceradoc-ruby#707): two CoreModel hub JSON texts
    /// in, the report `{"changes": [...]}` out — the same changes at the
    /// same paths as Ruby's `Ceradoc::Diff.compare`.
    #[wasm_bindgen(js_name = diffCore)]
    pub fn diff_core(a_core_json: &str, b_core_json: &str) -> Result<String, String> {
        let report = ceradoc_core::diff_core_report(a_core_json, b_core_json)?;
        to_json(&report)
    }

    // ---- Selagraph ----
    //
    // Each lane parses through its own grammar, so the wrapper builds the
    // engine from the artifact bundled for that lane.

    /// Parse Selagraph input into the Selagraph format-model JSON.
    #[wasm_bindgen(js_name = parseSelagraph)]
    pub fn parse_selagraph(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(SELAGRAPH_ARTIFACT)?;
        to_json(&engine.parse("document", input)?)
    }

    /// Parse Selagraph input directly to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = parseSelagraphToCore)]
    pub fn parse_selagraph_to_core(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(SELAGRAPH_ARTIFACT)?;
        to_json(&engine.parse_selagraph_to_core(input)?)
    }

    /// Serialize CoreModel hub JSON to Selagraph text.
    #[wasm_bindgen(js_name = serializeCoreToSelagraph)]
    pub fn serialize_core_to_selagraph(core_json: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(SELAGRAPH_ARTIFACT)?;
        let core = parse_json(core_json, "core")?;
        engine.serialize_core_to_selagraph(&core)
    }

    /// Selagraph -> Markdown bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertSelagraphToMarkdown)]
    pub fn convert_selagraph_to_markdown(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(SELAGRAPH_ARTIFACT)?;
        engine.convert_selagraph_to_markdown(input)
    }

    /// Selagraph -> AsciiDoc bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertSelagraphToAsciidoc)]
    pub fn convert_selagraph_to_asciidoc(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(SELAGRAPH_ARTIFACT)?;
        engine.convert_selagraph_to_asciidoc(input)
    }

    // ---- LaTeX ----

    /// Parse LaTeX input into the LaTeX format-model JSON.
    #[wasm_bindgen(js_name = parseLatex)]
    pub fn parse_latex(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(LATEX_ARTIFACT)?;
        to_json(&engine.parse("document", input)?)
    }

    /// Parse LaTeX input directly to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = parseLatexToCore)]
    pub fn parse_latex_to_core(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(LATEX_ARTIFACT)?;
        to_json(&engine.parse_latex_to_core(input)?)
    }

    /// Serialize CoreModel hub JSON to LaTeX text.
    #[wasm_bindgen(js_name = serializeCoreToLatex)]
    pub fn serialize_core_to_latex(core_json: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(LATEX_ARTIFACT)?;
        let core = parse_json(core_json, "core")?;
        engine.serialize_core_to_latex(&core)
    }

    /// LaTeX -> Markdown bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertLatexToMarkdown)]
    pub fn convert_latex_to_markdown(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(LATEX_ARTIFACT)?;
        engine.convert_latex_to_markdown(input)
    }

    /// LaTeX -> AsciiDoc bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertLatexToAsciidoc)]
    pub fn convert_latex_to_asciidoc(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(LATEX_ARTIFACT)?;
        engine.convert_latex_to_asciidoc(input)
    }

    // ---- reStructuredText ----

    /// Parse reStructuredText input into the RST format-model JSON.
    #[wasm_bindgen(js_name = parseRst)]
    pub fn parse_rst(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(RST_ARTIFACT)?;
        to_json(&engine.parse_rst(input)?)
    }

    /// Parse reStructuredText input directly to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = parseRstToCore)]
    pub fn parse_rst_to_core(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(RST_ARTIFACT)?;
        to_json(&engine.parse_rst_to_core(input)?)
    }

    /// Serialize CoreModel hub JSON to reStructuredText text.
    #[wasm_bindgen(js_name = serializeCoreToRst)]
    pub fn serialize_core_to_rst(core_json: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(RST_ARTIFACT)?;
        let core = parse_json(core_json, "core")?;
        engine.serialize_core_to_rst(&core)
    }

    /// reStructuredText -> Markdown bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertRstToMarkdown)]
    pub fn convert_rst_to_markdown(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(RST_ARTIFACT)?;
        engine.convert_rst_to_markdown(input)
    }

    /// reStructuredText -> AsciiDoc bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertRstToAsciidoc)]
    pub fn convert_rst_to_asciidoc(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(RST_ARTIFACT)?;
        engine.convert_rst_to_asciidoc(input)
    }


    // ---- CHAM ----

    /// Parse CHAM input into the CHAM format-model JSON.
    #[wasm_bindgen(js_name = parseCham)]
    pub fn parse_cham(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        to_json(&engine.parse_cham(input)?)
    }

    /// Parse CHAM input directly to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = parseChamToCore)]
    pub fn parse_cham_to_core(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        to_json(&engine.parse_cham_to_core(input)?)
    }

    /// Transform a CHAM format-model JSON to the CoreModel hub JSON.
    #[wasm_bindgen(js_name = chamToCore)]
    pub fn cham_to_core(format_model_json: &str) -> Result<String, String> {
        let format_model = parse_json(format_model_json, "cham format model")?;
        to_json(&ceradoc_core::cham_to_core(&format_model)?)
    }

    /// Transform a CoreModel hub JSON to the CHAM format-model JSON.
    #[wasm_bindgen(js_name = chamFromCore)]
    pub fn cham_from_core(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        to_json(&ceradoc_core::cham_from_core(&core)?)
    }

    /// Serialize a CHAM format-model JSON to CHAM text.
    #[wasm_bindgen(js_name = serializeChamModel)]
    pub fn serialize_cham_model(format_model_json: &str) -> Result<String, String> {
        let format_model = parse_json(format_model_json, "cham format model")?;
        ceradoc_core::cham_serialize::serialize_cham_model(&format_model)
    }

    /// Serialize CoreModel hub JSON to CHAM text.
    #[wasm_bindgen(js_name = serializeCoreToCham)]
    pub fn serialize_core_to_cham(core_json: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        let core = parse_json(core_json, "core")?;
        engine.serialize_core_to_cham(&core)
    }

    /// Parse CHAM input to CoreModel and serialize back to CHAM text.
    #[wasm_bindgen(js_name = toCham)]
    pub fn to_cham(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        engine.to_cham(input)
    }

    /// Validate CHAM input and return the diagnostics JSON list
    /// (`CHAM001`–`CHAM012`).
    #[wasm_bindgen(js_name = validateCham)]
    pub fn validate_cham(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        to_json(&engine.validate_cham(input)?)
    }

    /// CHAM -> Markdown bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertChamToMarkdown)]
    pub fn convert_cham_to_markdown(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        engine.convert_cham_to_markdown(input)
    }

    /// CHAM -> AsciiDoc bytes-in/bytes-out conversion.
    #[wasm_bindgen(js_name = convertChamToAsciidoc)]
    pub fn convert_cham_to_asciidoc(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        engine.convert_cham_to_asciidoc(input)
    }

    // ---- OSCAL ----

    /// Project CoreModel hub JSON text to the OSCAL catalog model JSON
    /// (`Ceradoc::Oscal.to_catalog(core).to_hash`).
    #[wasm_bindgen(js_name = oscalFromCore)]
    pub fn oscal_from_core(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        to_json(&ceradoc_core::oscal_from_core(&core)?)
    }

    /// Serialize CoreModel hub JSON text to OSCAL text in the requested
    /// format (`"yaml"` default, `"json"` or `"xml"`). An empty `uuid`
    /// means the catalog UUID is derived from the document.
    #[wasm_bindgen(js_name = coreToOscal)]
    pub fn core_to_oscal(
        core_json: &str,
        format: &str,
        pretty: bool,
        uuid: &str,
    ) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        let uuid = if uuid.is_empty() { None } else { Some(uuid) };
        ceradoc_core::core_to_oscal(&core, format, pretty, uuid)
    }

    // ---- ODT and DOCX container lanes (ceradoc-rs#31) ----

    /// Parse an ODT package (Uint8Array) into CoreModel hub JSON text.
    #[wasm_bindgen(js_name = parseOdtToCore)]
    pub fn parse_odt_to_core(input: &[u8]) -> Result<String, String> {
        let value = ceradoc_core::odt_to_core(input)?;
        serde_json::to_string(&value).map_err(|e| e.to_string())
    }

    /// Parse a DOCX package (Uint8Array) into CoreModel hub JSON text.
    #[wasm_bindgen(js_name = parseDocxToCore)]
    pub fn parse_docx_to_core(input: &[u8]) -> Result<String, String> {
        let value = ceradoc_core::docx_to_core(input)?;
        serde_json::to_string(&value).map_err(|e| e.to_string())
    }

    /// Serialize CoreModel hub JSON text to DOCX package bytes.
    #[wasm_bindgen(js_name = coreToDocx)]
    pub fn core_to_docx(core_json: &str) -> Result<Vec<u8>, String> {
        let core: serde_json::Value =
            serde_json::from_str(core_json).map_err(|e| format!("core json: {e}"))?;
        ceradoc_core::core_to_docx(&core)
    }

    // ---- HTML ----

    /// Parse HTML input straight to the CoreModel hub JSON through the
    /// engine's moxml-rs + leptris-rs lane (HTML has no format-model layer).
    #[wasm_bindgen(js_name = parseHtmlToCore)]
    pub fn parse_html_to_core(input: &str) -> Result<String, String> {
        to_json(&ceradoc_core::html::html_to_core(input)?)
    }

    /// Serialize CoreModel hub JSON to HTML through the engine's moxml-rs +
    /// leptris-rs lane.
    #[wasm_bindgen(js_name = coreToHtml)]
    pub fn core_to_html(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        ceradoc_core::html::core_to_html(&core)
    }

    /// AsciiDoc -> HTML bytes-in/bytes-out conversion through the shared
    /// engine and the moxml HTML serializer.
    #[wasm_bindgen(js_name = convertAsciidocToHtml)]
    pub fn convert_asciidoc_to_html(artifact_json: &str, input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(artifact_json)?;
        engine.convert_asciidoc_to_html(input)
    }

    /// Markdown -> HTML bytes-in/bytes-out conversion through the shared
    /// engine and the moxml HTML serializer.
    #[wasm_bindgen(js_name = convertMarkdownToHtml)]
    pub fn convert_markdown_to_html(input: &str) -> Result<String, String> {
        let format_model = ceradoc_core::parse_markdown(input)?;
        let core = ceradoc_core::md_to_core(&format_model)?;
        ceradoc_core::html::core_to_html(&core)
    }

    /// Selagraph -> HTML bytes-in/bytes-out conversion through the shared
    /// engine and the moxml HTML serializer.
    #[wasm_bindgen(js_name = convertSelagraphToHtml)]
    pub fn convert_selagraph_to_html(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(SELAGRAPH_ARTIFACT)?;
        engine.convert_selagraph_to_html(input)
    }

    /// LaTeX -> HTML bytes-in/bytes-out conversion through the shared engine
    /// and the moxml HTML serializer.
    #[wasm_bindgen(js_name = convertLatexToHtml)]
    pub fn convert_latex_to_html(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(LATEX_ARTIFACT)?;
        engine.convert_latex_to_html(input)
    }

    /// reStructuredText -> HTML bytes-in/bytes-out conversion through the
    /// shared engine and the moxml HTML serializer.
    #[wasm_bindgen(js_name = convertRstToHtml)]
    pub fn convert_rst_to_html(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(RST_ARTIFACT)?;
        engine.convert_rst_to_html(input)
    }

    /// CHAM -> HTML bytes-in/bytes-out conversion through the shared engine
    /// and the moxml HTML serializer.
    #[wasm_bindgen(js_name = convertChamToHtml)]
    pub fn convert_cham_to_html(input: &str) -> Result<String, String> {
        let engine = ceradoc_core::Engine::new(CHAM_ARTIFACT)?;
        engine.convert_cham_to_html(input)
    }

    // ---- Mirror ----

    /// Serialize CoreModel hub JSON to the Mirror node wire JSON
    /// (ProseMirror-compatible; the Rust port of Ruby
    /// `Ceradoc::Mirror.transform`). Mirror is serializer-side: there is
    /// no Mirror parse lane.
    #[wasm_bindgen(js_name = coreToMirror)]
    pub fn core_to_mirror(core_json: &str) -> Result<String, String> {
        let core = parse_json(core_json, "core")?;
        to_json(&ceradoc_core::mirror::core_to_mirror(&core)?)
    }

    // ---- LML model-schema lane (ceradoc-rs#33) ----

    /// Compile LML schema text into the sealed vocabulary table JSON.
    #[wasm_bindgen(js_name = lmlImport)]
    pub fn lml_import(lml_text: &str) -> Result<String, String> {
        ceradoc_core::lml_import(lml_text)
    }

    /// One class's definition from a vocabulary table JSON.
    #[wasm_bindgen(js_name = lmlDescribe)]
    pub fn lml_describe(import_json: &str, class_name: &str) -> Result<String, String> {
        ceradoc_core::lml_describe(import_json, class_name)
    }

    /// Hydrate an instance of the class from a data JSON and return its
    /// JSON wire.
    #[wasm_bindgen(js_name = lmlFill)]
    pub fn lml_fill(
        import_json: &str,
        class_name: &str,
        data_json: &str,
    ) -> Result<String, String> {
        ceradoc_core::lml_fill(import_json, class_name, data_json)
    }

    /// Fill an instance and serialize it through the model's own mappings
    /// as `json`, `yaml`, `toml` or `xml`.
    #[wasm_bindgen(js_name = lmlMaterialize)]
    pub fn lml_materialize(
        import_json: &str,
        class_name: &str,
        data_json: &str,
        format: &str,
    ) -> Result<String, String> {
        ceradoc_core::lml_materialize(import_json, class_name, data_json, format)
    }

    /// Validate a data JSON against the imported class schema: the
    /// diagnostics JSON list, `[]` when valid.
    #[wasm_bindgen(js_name = lmlValidate)]
    pub fn lml_validate(
        import_json: &str,
        class_name: &str,
        data_json: &str,
    ) -> Result<String, String> {
        ceradoc_core::lml_validate(import_json, class_name, data_json)
    }

    /// The runtime's JSON Schema for the imported vocabulary.
    #[wasm_bindgen(js_name = lmlSchemaJson)]
    pub fn lml_schema_json(import_json: &str, root: &str) -> Result<String, String> {
        ceradoc_core::lml_schema_json(import_json, root)
    }

    // ---- Batch ----

    /// Batch conversion (#47, ceradoc-ruby#674): `requests_json` is an array
    /// of `{input, from, to}` objects; returns the JSON array of per-item
    /// results (`{ok: true, output}` or `{ok: false, error: {code, message}}`),
    /// in request order. A failing item is data, never an exception.
    #[wasm_bindgen(js_name = convertMany)]
    pub fn convert_many(artifact_json: &str, requests_json: &str) -> Result<String, String> {
        let requests: Vec<ceradoc_core::ConvertRequest> = serde_json::from_str(requests_json)
            .map_err(|e| format!("requests json: {e}"))?;
        let results = ceradoc_core::convert_many_with_artifact(&requests, Some(artifact_json));
        serde_json::to_string(&results).map_err(|e| e.to_string())
    }

    /// Parse the sealed vector corpus manifest (`manifest.yml`) and return
    /// its JSON projection: schema, `native_reach` (per format, a `parse`
    /// and a `hub` flag), the derived `native_lane_formats`, the generated
    /// per-layer coverage statement, and the vector entries (#670,
    /// ceradoc-ruby#689).
    #[wasm_bindgen(js_name = conformanceManifest)]
    pub fn conformance_manifest(manifest_yml: &str) -> Result<String, String> {
        ceradoc_core::conformance::manifest_json(manifest_yml)
    }

    /// Compare a runtime's materialized model with the sealed model; returns
    /// the JSON diff report (`{"equal":true}` or the first diverging node
    /// path) (#670).
    #[wasm_bindgen(js_name = conformanceCompare)]
    pub fn conformance_compare(expected_json: &str, actual_json: &str) -> Result<String, String> {
        ceradoc_core::conformance::compare_json(expected_json, actual_json)
    }

    /// Canonical form of a model JSON text: sorted-key compact JSON, the
    /// shared canonical output every runtime compares against the sealed
    /// vectors (#670).
    #[wasm_bindgen(js_name = conformanceCanonical)]
    pub fn conformance_canonical(json_text: &str) -> Result<String, String> {
        ceradoc_core::conformance::canonical_json(json_text)
    }
