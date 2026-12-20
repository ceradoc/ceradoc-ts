//! The WASM projection of the ceradoc-rs engine: compiled to wasm32,
//! exposing the parse/transform surface to JS through wasm-bindgen. The
//! wire is JSON text — the typed TS wrapper parses it into the CoreModel shape.

    use wasm_bindgen::prelude::*;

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
