from backend.app.routers.ai import _parse_dashboard


def test_parse_dashboard_reads_structured_form_analysis():
    raw = '''```json
    {
      "summary": "This appears to be a scholarship application.",
      "form_title": "Scholarship Application",
      "issuing_organization": "Visible organization",
      "purpose": "Apply for student funding",
      "visible_fields": ["Applicant name", "Education"],
      "instructions": ["Complete all required fields"],
      "required_documents": ["Transcript"],
      "missing_information": ["Current semester"],
      "recommended_actions": ["Confirm the current official deadline"],
      "follow_up_question": "Which semester are you studying in?"
    }
    ```'''

    result = _parse_dashboard(raw)

    assert result["form_title"] == "Scholarship Application"
    assert result["visible_fields"] == ["Applicant name", "Education"]
    assert result["required_documents"] == ["Transcript"]
    assert result["follow_up_question"] == "Which semester are you studying in?"


def test_parse_dashboard_falls_back_safely_for_non_json_response():
    result = _parse_dashboard("The document is too blurry to read.")

    assert result["summary"] == "The document is too blurry to read."
    assert result["extracted_fields"] == {}
    assert result["recommended_actions"] == []
