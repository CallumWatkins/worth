use super::*;

#[test]
fn validation_distinguishes_missing_text_from_invalid_characters() {
    ["", " ", "\u{00a0}\u{3000}", "\t", "\r\n"]
        .into_iter()
        .for_each(|value| {
            assert_eq!(
                validate_label(value, &()).unwrap_err().to_string(),
                "Enter an identifier"
            );
        });
    [
        "first\nsecond",
        "number\r",
        "number\t",
        "\0number",
        "number\u{2028}",
    ]
    .into_iter()
    .for_each(|value| {
        assert_eq!(
            validate_label(value, &()).unwrap_err().to_string(),
            "Identifier must be on one line without control characters"
        );
        assert_eq!(
            validate_value(value, &()).unwrap_err().to_string(),
            "Value must be on one line without control characters"
        );
    });
    assert_eq!(
        validate_label(&"名".repeat(81), &())
            .unwrap_err()
            .to_string(),
        "Identifier must be 80 characters or fewer"
    );
}

#[test]
fn values_allow_blank_text_but_still_reject_controls_and_excess_length() {
    ["", " ", "\u{00a0}\u{3000}"].into_iter().for_each(|value| {
        assert!(validate_value(value, &()).is_ok());
    });
    ["\t", "\n", "\r\n", "\0", "\u{2028}"]
        .into_iter()
        .for_each(|value| {
            assert_eq!(
                validate_value(value, &()).unwrap_err().to_string(),
                "Value must be on one line without control characters"
            );
        });
    assert!(validate_value(&"名".repeat(250), &()).is_ok());
    assert_eq!(
        validate_value(&"名".repeat(251), &())
            .unwrap_err()
            .to_string(),
        "Value must be 250 characters or fewer"
    );
}

#[test]
fn canonicalization_is_shared_unicode_aware_and_preserves_significant_characters() {
    assert_eq!(canonicalize_identifier(" 00-12\u{00a0}34.56 "), "00123456");
    assert_eq!(canonicalize_identifier("ÄBC—００１/_%"), "äbc００１/_%");
    assert_eq!(canonicalize_identifier(" - .\t"), "");
}
