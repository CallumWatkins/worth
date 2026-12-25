use garde::Validate;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use specta::Type;

#[derive(Debug, Clone, Serialize, Deserialize, Type, JsonSchema, Validate, PartialEq, Eq)]
pub struct IdentifierInput {
    #[garde(custom(validate_label))]
    #[schemars(
        length(min = 1, max = 80),
        pattern(r"^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]*[^\s\u0000-\u001f\u007f-\u009f\u2028\u2029][^\u0000-\u001f\u007f-\u009f\u2028\u2029]*$"),
        extend("x-validation" = serde_json::json!({
            "required": "Enter an identifier",
            "blank": "Enter an identifier",
            "pattern": "Identifier must be on one line without control characters",
            "maxLength": "Identifier must be 80 characters or fewer"
        }))
    )]
    pub label: String,
    #[garde(custom(validate_value))]
    #[schemars(
        length(max = 250),
        pattern(r"^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]*$"),
        extend("x-validation" = serde_json::json!({
            "type": "Value must be text",
            "pattern": "Value must be on one line without control characters",
            "maxLength": "Value must be 250 characters or fewer"
        }))
    )]
    pub value: String,
}

fn validate_label(value: &str, _ctx: &()) -> garde::Result {
    validate_text(
        value,
        80,
        Some("Enter an identifier"),
        "Identifier must be on one line without control characters",
        "Identifier must be 80 characters or fewer",
    )
}

fn validate_value(value: &str, _ctx: &()) -> garde::Result {
    validate_text(
        value,
        250,
        None,
        "Value must be on one line without control characters",
        "Value must be 250 characters or fewer",
    )
}

fn validate_text(
    value: &str,
    max: usize,
    required: Option<&str>,
    invalid: &str,
    too_long: &str,
) -> garde::Result {
    if let Some(required) = required.filter(|_| value.trim().is_empty()) {
        return Err(garde::Error::new(required));
    }
    if value
        .chars()
        .any(|ch| ch.is_control() || matches!(ch, '\u{2028}' | '\u{2029}'))
    {
        return Err(garde::Error::new(invalid));
    }
    if value.chars().count() > max {
        return Err(garde::Error::new(too_long));
    }
    Ok(())
}

pub fn normalize_identifiers(identifiers: &[IdentifierInput]) -> Vec<IdentifierInput> {
    identifiers
        .iter()
        .map(|identifier| IdentifierInput {
            label: identifier.label.trim().to_owned(),
            value: identifier.value.trim().to_owned(),
        })
        .filter(|identifier| !identifier.label.is_empty() || !identifier.value.is_empty())
        .collect()
}

/// Search-only normalization, shared by stored values and queries for every label.
/// Keep other punctuation literal (for example slashes in provider references).
pub fn canonicalize_identifier(value: &str) -> String {
    value
        .chars()
        .filter(|ch| !ch.is_whitespace() && !matches!(ch, '-' | '.' | '\u{2010}'..='\u{2014}'))
        .flat_map(char::to_lowercase)
        .collect()
}

#[cfg(test)]
mod tests;
