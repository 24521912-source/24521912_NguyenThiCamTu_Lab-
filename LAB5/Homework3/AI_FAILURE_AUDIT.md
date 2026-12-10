### T08 - Case-sensitive HTML attribute assertion

- Issue: One component test failed because the AI-generated assertion expected lowercase `maxlength`, while React rendered `maxLength`.
- Root cause: The AI assumed a specific attribute casing in static HTML output.
- Resolution: Converted the rendered HTML to lowercase before checking the attribute.
- Prevention: Avoid case-sensitive assertions for case-insensitive HTML attributes.