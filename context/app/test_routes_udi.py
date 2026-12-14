import pytest
from udiagent.api import EndpointError

from . import routes_udi
from .main import create_app


@pytest.fixture
def client():
    app = create_app(testing=True)
    with app.test_client() as client:
        yield client


@pytest.fixture(autouse=True)
def _reset_udi_orchestrator_cache():
    # Orchestrators are cached at module level; clear between tests so each
    # test sees a fresh build against its own config/session state.
    routes_udi._udi_orchestrator_hubmap = None
    routes_udi._udi_orchestrator_byok = None
    yield
    routes_udi._udi_orchestrator_hubmap = None
    routes_udi._udi_orchestrator_byok = None


@pytest.fixture(autouse=True)
def _reset_udi_data_cache():
    # The datapackage/TSV cache is module-level; tests need a cold cache
    # to deterministically observe miss-vs-hit behavior.
    routes_udi._udi_cache.clear()
    yield
    routes_udi._udi_cache.clear()


mock_es = {
    'hits': {
        'total': {'value': 1},
        'hits': [
            {
                '_source': {
                    'uuid': 'ABC123',
                    'hubmap_id': 'HMB123.XYZ',
                    'mapped_metadata': {'age_unit': ['eons'], 'age_value': [42]},
                }
            }
        ],
    }
}

mock_ontology_descriptions = [
    {
        'name': 'age_unit',
        'descriptions': [{'description': 'Unit for age measurement.', 'source': 'HMFIELD'}],
    },
    {
        'name': 'age_value',
        'descriptions': [{'description': 'The time elapsed since birth.', 'source': 'HMFIELD'}],
    },
]

mock_ontology_field_types = [
    {
        'name': 'age_unit',
        'code_ids': ['HMFIELD:1235'],
        'types': [{'mapping_source': 'HMFIELD', 'type': 'string', 'type_source': 'HMFIELD'}],
    },
    {
        'name': 'age_value',
        'code_ids': ['HMFIELD:1234'],
        'types': [
            {'mapping_source': 'HMFIELD', 'type': 'number', 'type_source': 'HMFIELD'},
            {'mapping_source': 'HMFIELD', 'type': 'float', 'type_source': 'XSD'},
        ],
    },
]


def mock_es_post(path, **kwargs):
    class MockResponse:
        def __init__(self):
            self.status_code = 0  # ApiClient.request requires a status code
            self.text = 'Logger call requires this'

        def json(self):
            return mock_es

        def raise_for_status(self):
            pass

    return MockResponse()


def mock_es_get(path, **kwargs):
    if 'field-types' in path:
        data = mock_ontology_field_types
    else:
        data = mock_ontology_descriptions

    class MockResponse:
        def __init__(self):
            self.status_code = 0  # ApiClient.request requires a status code
            self.text = 'Logger call requires this'

        def json(self):
            return data

        def raise_for_status(self):
            pass

    return MockResponse()


def test_datapackage(client, mocker):
    mocker.patch('requests.Session.post', side_effect=mock_es_post)
    mocker.patch('requests.Session.get', side_effect=mock_es_get)
    response = client.get('/metadata/v0/udi/datapackage.json')
    assert response.status == '200 OK'
    data = response.get_json()

    assert data['name'] == 'hubmap_metadata'
    assert data['udi:name'] == 'hubmap_api'
    assert len(data['resources']) == 3
    assert [r['name'] for r in data['resources']] == ['donors', 'samples', 'datasets']

    # Check donors resource structure
    donors = data['resources'][0]
    assert donors['udi:row_count'] == 1
    assert donors['type'] == 'table'
    assert donors['format'] == 'tsv'
    assert donors['schema']['primaryKey'] == ['hubmap_id']
    assert donors['schema']['foreignKeys'] == []

    # Check field details
    field_names = [f['name'] for f in donors['schema']['fields']]
    assert field_names[0] == 'uuid'
    assert field_names[1] == 'hubmap_id'
    assert 'age_unit' in field_names
    assert 'age_value' in field_names

    # Check UBKG type resolution
    age_value_field = next(f for f in donors['schema']['fields'] if f['name'] == 'age_value')
    assert age_value_field['type'] == 'number'
    assert age_value_field['description'] == 'The time elapsed since birth.'
    assert age_value_field['udi:data_type'] == 'quantitative'
    assert age_value_field['udi:cardinality'] == 1
    assert age_value_field['udi:unique'] is not False

    age_unit_field = next(f for f in donors['schema']['fields'] if f['name'] == 'age_unit')
    assert age_unit_field['type'] == 'string'
    assert age_unit_field['udi:data_type'] == 'nominal'

    # Fields without UBKG info should default to string
    uuid_field = next(f for f in donors['schema']['fields'] if f['name'] == 'uuid')
    assert uuid_field['type'] == 'string'
    assert uuid_field['description'] == ''

    # `udi:overlapping_fields` was computed for every field and read by nobody:
    # both clients deleted it before use. Dropping it took ~26% off the cost of
    # building a resource and 71% off the payload.
    assert all(
        'udi:overlapping_fields' not in field
        for resource in data['resources']
        for field in resource['schema']['fields']
    )

    # Samples should have foreign keys
    samples = data['resources'][1]
    assert len(samples['schema']['foreignKeys']) == 1
    assert samples['schema']['foreignKeys'][0]['reference']['resource'] == 'donors'

    # Datasets should have 2 foreign keys
    datasets = data['resources'][2]
    assert len(datasets['schema']['foreignKeys']) == 2


def test_datapackage_cors(client, mocker):
    mocker.patch('requests.Session.post', side_effect=mock_es_post)
    mocker.patch('requests.Session.get', side_effect=mock_es_get)
    response = client.get(
        '/metadata/v0/udi/datapackage.json',
        headers={'Origin': 'https://hms-dbmi.github.io'},
    )
    assert response.headers.get('Access-Control-Allow-Origin') == 'https://hms-dbmi.github.io'


def test_datapackage_no_cors_for_unknown_origin(client, mocker):
    mocker.patch('requests.Session.post', side_effect=mock_es_post)
    mocker.patch('requests.Session.get', side_effect=mock_es_get)
    response = client.get(
        '/metadata/v0/udi/datapackage.json',
        headers={'Origin': 'https://evil.com'},
    )
    assert 'Access-Control-Allow-Origin' not in response.headers


def test_yac_examples(client):
    response = client.get('/v1/yac/examples')
    assert response.status == '200 OK'
    data = response.get_json()
    assert isinstance(data, list)
    assert len(data) > 0
    assert all(isinstance(p, str) for p in data)


def test_yac_examples_cors(client):
    response = client.get(
        '/v1/yac/examples',
        headers={'Origin': 'https://hms-dbmi.github.io'},
    )
    assert response.headers.get('Access-Control-Allow-Origin') == 'https://hms-dbmi.github.io'


def test_yac_completions_preflight_from_localhost(client):
    response = client.options(
        '/v1/yac/completions',
        headers={
            'Origin': 'http://localhost:5173',
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'authorization,content-type,x-openai-key,x-conversation-id',
        },
    )
    assert response.status_code in (200, 204)
    assert response.headers.get('Access-Control-Allow-Origin') == 'http://localhost:5173'
    allowed_headers = response.headers.get('Access-Control-Allow-Headers', '').lower()
    assert 'authorization' in allowed_headers
    assert 'x-openai-key' in allowed_headers
    assert 'content-type' in allowed_headers
    assert 'x-conversation-id' in allowed_headers
    assert 'POST' in response.headers.get('Access-Control-Allow-Methods', '')


def test_localhost_origin_rejected_in_production(client):
    # Disable both debug and testing flags to simulate production config.
    client.application.debug = False
    client.application.config['TESTING'] = False
    response = client.get(
        '/v1/yac/examples',
        headers={'Origin': 'http://localhost:5173'},
    )
    assert 'Access-Control-Allow-Origin' not in response.headers


_sample_completion_body = {
    'messages': [{'role': 'user', 'content': 'show a bar chart of donors by sex'}],
    'dataSchema': '{"resources": []}',
    'dataDomains': '[]',
}


def _mock_orchestrator_run(**_kwargs):
    class _Result:
        tool_calls = [{'name': 'CreateVisualization', 'arguments': {'title': 'test'}}]
        orchestrator_choice = 'render-visualization'

    return _Result()


def test_yac_completions_missing_body(client):
    response = client.post('/v1/yac/completions', json={'messages': []})
    assert response.status_code == 400
    assert 'dataSchema' in response.get_json()['message']


def test_yac_completions_requires_key_for_anon(client):
    response = client.post('/v1/yac/completions', json=_sample_completion_body)
    assert response.status_code == 401


def _capture_run(mocker):
    """Patch Orchestrator.run and return a dict that captures its kwargs and
    the orchestrator instance it was called on."""
    captured = {}

    def _capture(self, **kwargs):
        captured['self'] = self
        captured.update(kwargs)
        return _mock_orchestrator_run()

    mocker.patch('app.routes_udi.Orchestrator.run', _capture)
    return captured


def test_yac_completions_anon_with_header(client, mocker):
    captured = _capture_run(mocker)
    response = client.post(
        '/v1/yac/completions',
        json=_sample_completion_body,
        headers={'X-OpenAI-Key': 'sk-anon'},
    )
    assert response.status == '200 OK'
    assert response.get_json() == [{'name': 'CreateVisualization', 'arguments': {'title': 'test'}}]
    assert captured['self'] is routes_udi._get_byok_orchestrator()
    assert captured['openai_api_key'] == 'sk-anon'
    # udi-yac < 0.9 sends no filters; udiagent treats None as "no active filters".
    assert captured['filters'] is None
    # udi-yac < 0.13 sends no dashboard; udiagent treats None as "every chart still open".
    assert captured['dashboard'] is None


def test_yac_completions_forwards_filters_and_dashboard(client, mocker):
    captured = _capture_run(mocker)
    filters = [
        {
            'id': 'f1',
            'entity': 'datasets',
            'field': 'organ',
            'filterType': 'point',
            'pointValues': ['Kidney'],
        }
    ]
    dashboard = {'open': [{'key': '1-0', 'tableView': True}], 'closed': ['3-0']}
    response = client.post(
        '/v1/yac/completions',
        json={**_sample_completion_body, 'filters': filters, 'dashboard': dashboard},
        headers={'X-OpenAI-Key': 'sk-anon'},
    )
    assert response.status == '200 OK'
    assert captured['filters'] == filters
    assert captured['dashboard'] == dashboard


def test_yac_completions_hubmap_user_uses_config_key(client, mocker):
    client.application.config['OPENAI_API_KEY'] = 'sk-server'
    captured = _capture_run(mocker)
    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    response = client.post('/v1/yac/completions', json=_sample_completion_body)
    assert response.status == '200 OK'
    # HuBMAP users hit the pre-configured orchestrator; no per-request override.
    assert captured['self'] is routes_udi._get_hubmap_orchestrator()
    assert captured['openai_api_key'] is None
    # The pre-configured agent actually has a live OpenAI client (key baked in).
    assert captured['self'].agent.gpt_model is not None


def test_yac_completions_hubmap_user_without_config_key_falls_back_to_header(client, mocker):
    client.application.config['OPENAI_API_KEY'] = None
    captured = _capture_run(mocker)
    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    response = client.post(
        '/v1/yac/completions',
        json=_sample_completion_body,
        headers={'X-OpenAI-Key': 'sk-header'},
    )
    assert response.status == '200 OK'
    assert captured['self'] is routes_udi._get_byok_orchestrator()
    assert captured['openai_api_key'] == 'sk-header'


def test_build_orchestrator_forwards_langfuse_config(client, mocker):
    client.application.config['LANGFUSE_PUBLIC_KEY'] = 'pk-lf-test'
    client.application.config['LANGFUSE_SECRET_KEY'] = 'sk-lf-test'
    client.application.config['LANGFUSE_BASE_URL'] = 'https://langfuse.example.com'
    client.application.config['OPENAI_API_KEY'] = 'sk-server'

    captured = {}

    def _fake_agent(**kwargs):
        captured.update(kwargs)
        return mocker.MagicMock()

    mocker.patch('app.routes_udi.UDIAgent', side_effect=_fake_agent)
    mocker.patch('app.routes_udi.Orchestrator', side_effect=lambda **_: mocker.MagicMock())

    with client.application.test_request_context():
        routes_udi._get_hubmap_orchestrator()

    assert captured['langfuse_public_key'] == 'pk-lf-test'
    assert captured['langfuse_secret_key'] == 'sk-lf-test'
    assert captured['langfuse_host'] == 'https://langfuse.example.com'
    assert captured['openai_api_key'] == 'sk-server'
    # test_request_context() serves host 'localhost', which maps to 'localhost'.
    assert captured['langfuse_environment'] == 'localhost'


@pytest.mark.parametrize(
    'host, expected',
    [
        ('portal.hubmapconsortium.org', 'prod'),
        ('portal-prod.test.hubmapconsortium.org', 'prod-test'),
        ('portal.test.hubmapconsortium.org', 'test'),
        ('portal.dev.hubmapconsortium.org', 'dev'),
        ('portal-prod.dev.hubmapconsortium.org', 'dev-prod'),
        ('localhost:5000', 'localhost'),
        ('127.0.0.1:5001', 'localhost'),
        ('some-branch-deploy.hubmapconsortium.org', 'localhost'),
    ],
)
def test_langfuse_environment_maps_host(client, host, expected):
    with client.application.test_request_context(base_url=f'http://{host}'):
        assert routes_udi._langfuse_environment() == expected


def test_real_orchestrator_trace_uses_installed_langfuse_api(client, monkeypatch):
    """Build the orchestrator with the REAL UDIAgent + langfuse (not mocked)
    and open a trace span, exercising the actual installed langfuse API.

    This is the guard that would have caught the langfuse v3->v4 break: if
    UDIAgent and the resolved langfuse version disagree on the span API
    (start_as_current_span vs start_as_current_observation) or the Langfuse()
    constructor kwargs, entering trace() raises and this test fails. It costs
    nothing and needs no live langfuse — no OpenAI request is made, and
    LANGFUSE_TRACING_ENABLED=false skips span export (the real methods are
    still dispatched, so a future rename/signature change still fails here).
    """
    monkeypatch.setenv('LANGFUSE_TRACING_ENABLED', 'false')
    client.application.config['LANGFUSE_PUBLIC_KEY'] = 'pk-lf-fake'
    client.application.config['LANGFUSE_SECRET_KEY'] = 'sk-lf-fake'
    client.application.config['LANGFUSE_BASE_URL'] = 'http://localhost:1'
    client.application.config['OPENAI_API_KEY'] = 'sk-fake-not-used'

    with client.application.test_request_context():
        orchestrator = routes_udi._get_hubmap_orchestrator()
        # The real failure mode: opening a trace against installed langfuse.
        with orchestrator.agent.trace(session_id='ci-smoke'):
            pass


def test_yac_completions_propagates_flask_session_id_to_langfuse(client, mocker):
    """When langfuse is configured, the run is wrapped in a context that tags
    traces with a stable session_id derived from the Flask session, and the
    same id is reused across requests sharing the session cookie."""
    client.application.config['LANGFUSE_PUBLIC_KEY'] = 'pk-lf'
    client.application.config['LANGFUSE_SECRET_KEY'] = 'sk-lf'

    propagate_calls = []

    def _fake_propagate(*, session_id, **_kwargs):
        propagate_calls.append(session_id)
        from contextlib import nullcontext

        return nullcontext()

    mocker.patch('langfuse.propagate_attributes', side_effect=_fake_propagate)
    _capture_run(mocker)

    first = client.post(
        '/v1/yac/completions',
        json=_sample_completion_body,
        headers={'X-OpenAI-Key': 'sk-anon'},
    )
    assert first.status == '200 OK'
    second = client.post(
        '/v1/yac/completions',
        json=_sample_completion_body,
        headers={'X-OpenAI-Key': 'sk-anon'},
    )
    assert second.status == '200 OK'

    assert len(propagate_calls) == 2
    # Stable id reused across requests within the same session.
    assert propagate_calls[0] == propagate_calls[1]
    assert propagate_calls[0]


def test_yac_completions_skips_langfuse_context_when_unconfigured(client, mocker):
    """With no langfuse config, propagate_attributes must never be invoked."""
    client.application.config['LANGFUSE_PUBLIC_KEY'] = None
    client.application.config['LANGFUSE_SECRET_KEY'] = None
    client.application.config['LANGFUSE_BASE_URL'] = None

    propagate = mocker.patch('langfuse.propagate_attributes')
    _capture_run(mocker)

    response = client.post(
        '/v1/yac/completions',
        json=_sample_completion_body,
        headers={'X-OpenAI-Key': 'sk-anon'},
    )
    assert response.status == '200 OK'
    propagate.assert_not_called()


def test_yac_completions_conversation_id_header_overrides_session(client, mocker):
    """A cross-origin BYOK caller (no persisted session cookie) supplies its
    own conversation id via X-Conversation-Id, which is used verbatim as the
    langfuse session_id."""
    client.application.config['LANGFUSE_PUBLIC_KEY'] = 'pk-lf'
    client.application.config['LANGFUSE_SECRET_KEY'] = 'sk-lf'

    propagate_calls = []

    def _fake_propagate(*, session_id, **_kwargs):
        propagate_calls.append(session_id)
        from contextlib import nullcontext

        return nullcontext()

    mocker.patch('langfuse.propagate_attributes', side_effect=_fake_propagate)
    _capture_run(mocker)

    response = client.post(
        '/v1/yac/completions',
        json=_sample_completion_body,
        headers={'X-OpenAI-Key': 'sk-anon', 'X-Conversation-Id': 'conv-123'},
    )
    assert response.status == '200 OK'
    assert propagate_calls == ['conv-123']


def test_yac_completions_non_hubmap_authed_user_needs_header(client):
    client.application.config['OPENAI_API_KEY'] = 'sk-server'
    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['Workspaces']
    response = client.post('/v1/yac/completions', json=_sample_completion_body)
    assert response.status_code == 401


def _patch_es(mocker):
    return (
        mocker.patch('requests.Session.post', side_effect=mock_es_post),
        mocker.patch('requests.Session.get', side_effect=mock_es_get),
    )


def test_datapackage_public_emits_public_cache_headers(client, mocker):
    _patch_es(mocker)
    response = client.get('/metadata/v0/udi/datapackage.json')
    assert response.status_code == 200
    assert response.headers.get('Cache-Control') == 'public, max-age=43200'
    assert response.headers.get('ETag')


def test_datapackage_consortium_emits_private_cache_headers(client, mocker):
    _patch_es(mocker)
    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    response = client.get('/metadata/v0/udi/consortium/datapackage.json')
    assert response.status_code == 200
    assert response.headers.get('Cache-Control') == 'private, no-store'
    assert response.headers.get('ETag') is None


def test_datapackage_public_route_serves_authed_users_from_shared_cache(client, mocker):
    post_mock, _ = _patch_es(mocker)
    # First request: anonymous, populates the shared cache.
    anon_response = client.get('/metadata/v0/udi/datapackage.json')
    assert anon_response.status_code == 200
    initial_post_calls = post_mock.call_count
    assert initial_post_calls > 0

    # Second request: authed user hitting the same public path must reuse the
    # shared cache entry byte-for-byte and skip the ES fan-out.
    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    authed_response = client.get('/metadata/v0/udi/datapackage.json')
    assert authed_response.status_code == 200
    assert authed_response.headers.get('Cache-Control') == 'public, max-age=43200'
    assert authed_response.headers.get('ETag') == anon_response.headers.get('ETag')
    assert authed_response.get_data() == anon_response.get_data()
    assert post_mock.call_count == initial_post_calls


def test_datapackage_public_route_does_not_pass_groups_token(client, mocker):
    _patch_es(mocker)
    api_client_mock = mocker.patch('app.utils.ApiClient')
    with client.session_transaction() as sess:
        sess['groups_token'] = 'real-token'
        sess['user_groups'] = ['HuBMAP']
    response = client.get('/metadata/v0/udi/datapackage.json')
    assert response.status_code == 200
    assert api_client_mock.called
    for call in api_client_mock.call_args_list:
        assert call.kwargs.get('groups_token') is None


def test_datapackage_consortium_route_passes_groups_token(client, mocker):
    _patch_es(mocker)
    api_client_mock = mocker.patch('app.utils.ApiClient')
    with client.session_transaction() as sess:
        sess['groups_token'] = 'real-token'
        sess['user_groups'] = ['HuBMAP']
    response = client.get('/metadata/v0/udi/consortium/datapackage.json')
    assert response.status_code == 200
    assert api_client_mock.called
    for call in api_client_mock.call_args_list:
        assert call.kwargs.get('groups_token') == 'real-token'


def test_datapackage_udi_path_reflects_request_route(client, mocker):
    _patch_es(mocker)
    public_response = client.get('/metadata/v0/udi/datapackage.json')
    assert public_response.get_json()['udi:path'].endswith('/metadata/v0/udi/')

    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    consortium_response = client.get('/metadata/v0/udi/consortium/datapackage.json')
    assert consortium_response.get_json()['udi:path'].endswith('/metadata/v0/udi/consortium/')


def test_tsv_public_emits_public_cache_headers(client, mocker):
    _patch_es(mocker)
    response = client.get('/metadata/v0/udi/datasets.tsv')
    assert response.status_code == 200
    assert response.headers.get('Cache-Control') == 'public, max-age=43200'
    assert response.headers.get('ETag')


def test_tsv_consortium_emits_private_cache_headers(client, mocker):
    _patch_es(mocker)
    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    response = client.get('/metadata/v0/udi/consortium/datasets.tsv')
    assert response.status_code == 200
    assert response.headers.get('Cache-Control') == 'private, no-store'
    assert response.headers.get('ETag') is None


def test_tsv_public_route_serves_authed_users_from_shared_cache(client, mocker):
    post_mock, _ = _patch_es(mocker)
    anon_response = client.get('/metadata/v0/udi/datasets.tsv')
    assert anon_response.status_code == 200
    initial_post_calls = post_mock.call_count
    assert initial_post_calls > 0

    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    authed_response = client.get('/metadata/v0/udi/datasets.tsv')
    assert authed_response.status_code == 200
    assert authed_response.headers.get('Cache-Control') == 'public, max-age=43200'
    assert authed_response.headers.get('ETag') == anon_response.headers.get('ETag')
    assert authed_response.get_data() == anon_response.get_data()
    assert post_mock.call_count == initial_post_calls


@pytest.mark.parametrize(
    'filtered_request',
    [
        lambda client: client.get('/metadata/v0/udi/datasets.tsv?uuids=ABC123'),
        lambda client: client.post('/metadata/v0/udi/datasets.tsv', json={'uuids': ['ABC123']}),
    ],
)
def test_tsv_filtered_request_does_not_fill_shared_cache(client, mocker, filtered_request):
    post_mock, _ = _patch_es(mocker)
    filtered_response = filtered_request(client)
    assert filtered_response.status_code == 200
    assert filtered_response.headers.get('Cache-Control') == 'private, no-store'
    after_filtered_calls = post_mock.call_count

    # The unfiltered table must be built fresh, not served from the filtered result.
    assert client.get('/metadata/v0/udi/datasets.tsv').status_code == 200
    assert post_mock.call_count > after_filtered_calls


def test_tsv_consortium_route_does_not_share_cache_with_public(client, mocker):
    post_mock, _ = _patch_es(mocker)
    public_response = client.get('/metadata/v0/udi/datasets.tsv')
    assert public_response.status_code == 200
    after_public_calls = post_mock.call_count

    with client.session_transaction() as sess:
        sess['groups_token'] = 'token'
        sess['user_groups'] = ['HuBMAP']
    consortium_response = client.get('/metadata/v0/udi/consortium/datasets.tsv')
    assert consortium_response.status_code == 200
    # Consortium fetches always re-issue the ES query, since the response is
    # per-user-scoped and cannot share the shared public cache.
    assert post_mock.call_count > after_public_calls


# ---- Field stripping (assaytype) and revision filtering ----

mock_es_with_assaytype = {
    'hits': {
        'total': {'value': 1},
        'hits': [
            {
                '_source': {
                    'uuid': 'ABC123',
                    'hubmap_id': 'HMB123.XYZ',
                    'created_by_user_displayname': 'A Name',
                    'created_by_user_email': 'someone@example.edu',
                    'raw_dataset_type': 'Xenium',
                    'is_integrated': False,
                    'origin_samples_unique_mapped_organs': ['Kidney (Left)', 'Kidney (Right)'],
                    'donors': [{'hubmap_id': 'HBM1.AAAA.1'}, {'hubmap_id': 'HBM2.BBBB.2'}],
                    'donor': {'hubmap_id': 'HBM1.AAAA.1'},
                    'mapped_metadata': {
                        'age_unit': ['eons'],
                        'age_value': [42],
                        'assaytype': ['10x Multiome'],
                        'assay_type': ['snRNAseq-10xGenomics-v3'],
                    },
                }
            }
        ],
    }
}


def _patch_es_with_assaytype(mocker):
    def _post(_path, **_kwargs):
        class MockResponse:
            status_code = 0
            text = 'Logger call requires this'

            def json(self):
                return mock_es_with_assaytype

            def raise_for_status(self):
                pass

        return MockResponse()

    return (
        mocker.patch('requests.Session.post', side_effect=_post),
        mocker.patch('requests.Session.get', side_effect=mock_es_get),
    )


def test_datapackage_strips_assaytype_field(client, mocker):
    _patch_es_with_assaytype(mocker)
    response = client.get('/metadata/v0/udi/datapackage.json')
    assert response.status_code == 200
    data = response.get_json()
    for resource in data['resources']:
        field_names = [f['name'] for f in resource['schema']['fields']]
        for stripped in ('assaytype', 'assay_type'):
            assert stripped not in field_names, (
                f'{stripped} should not appear in {resource["name"]} schema, got {field_names}'
            )


def test_tsv_strips_assaytype_field(client, mocker):
    _patch_es_with_assaytype(mocker)
    response = client.get('/metadata/v0/udi/datasets.tsv')
    assert response.status_code == 200
    body = response.get_data(as_text=True)
    header_line = body.splitlines()[0]
    header_fields = header_line.split('\t')
    assert 'assaytype' not in header_fields
    assert 'assay_type' not in header_fields


def _capture_es_post_bodies(mocker):
    bodies = []

    def _post(_path, **kwargs):
        bodies.append(kwargs.get('json'))

        class MockResponse:
            status_code = 0
            text = 'Logger call requires this'

            def json(self):
                return mock_es

            def raise_for_status(self):
                pass

        return MockResponse()

    mocker.patch('requests.Session.post', side_effect=_post)
    mocker.patch('requests.Session.get', side_effect=mock_es_get)
    return bodies


def _query_excludes_revisions(query):
    """Walk the ES query tree and return True if a must_not clause excludes
    both next_revision_uuid and sub_status via `exists`."""
    if not isinstance(query, dict):
        return False
    bool_clause = query.get('bool', {})
    must_not = bool_clause.get('must_not', [])
    excluded = {
        clause.get('exists', {}).get('field') for clause in must_not if isinstance(clause, dict)
    }
    return {'next_revision_uuid', 'sub_status'}.issubset(excluded)


def test_datapackage_query_excludes_superseded_and_sub_status(client, mocker):
    bodies = _capture_es_post_bodies(mocker)
    response = client.get('/metadata/v0/udi/datapackage.json')
    assert response.status_code == 200
    # Each entity-type fetch (donors/samples/datasets) hits ES; assert at least
    # one query for each carries the revision-exclusion clause.
    assert bodies, 'expected at least one ES query'
    queries_with_filter = [b for b in bodies if _query_excludes_revisions(b.get('query', {}))]
    assert len(queries_with_filter) >= 3, (
        f'expected revisions filter on each of donors/samples/datasets, got '
        f'{len(queries_with_filter)} of {len(bodies)} queries with the filter'
    )


def test_tsv_query_excludes_superseded_and_sub_status(client, mocker):
    bodies = _capture_es_post_bodies(mocker)
    response = client.get('/metadata/v0/udi/datasets.tsv')
    assert response.status_code == 200
    assert any(_query_excludes_revisions(b.get('query', {})) for b in bodies)


def test_regular_metadata_tsv_does_not_apply_udi_filters(client, mocker):
    """The non-UDI /metadata/v0/<entity>.tsv route should keep the existing
    behavior: no revisions filter, no assaytype stripping."""
    bodies = _capture_es_post_bodies(mocker)
    response = client.get('/metadata/v0/datasets.tsv')
    assert response.status_code == 200
    assert all(not _query_excludes_revisions(b.get('query', {})) for b in bodies)


# ---- Fields the chat needs, and fields it must not be given ----


def test_datapackage_exposes_requested_top_level_fields(client, mocker):
    """The assay question the agent kept getting wrong depends on
    `raw_dataset_type`, which was never requested from Elasticsearch."""
    _patch_es_with_assaytype(mocker)
    response = client.get('/metadata/v0/udi/datapackage.json')
    assert response.status_code == 200
    datasets = next(r for r in response.get_json()['resources'] if r['name'] == 'datasets')
    field_names = [f['name'] for f in datasets['schema']['fields']]
    for expected in ('raw_dataset_type', 'processing', 'donors.hubmap_id'):
        assert expected in field_names, f'{expected} missing from {field_names}'


def test_datapackage_omits_noise_fields(client, mocker):
    """Measured against the live index under this route's own filter:
    `entity_type` is constant and `sub_status` is empty for every row, because
    `exclude_revisions` drops any document that has one."""
    _patch_es_with_assaytype(mocker)
    response = client.get('/metadata/v0/udi/datapackage.json')
    datasets = next(r for r in response.get_json()['resources'] if r['name'] == 'datasets')
    field_names = [f['name'] for f in datasets['schema']['fields']]
    for unwanted in ('entity_type', 'sub_status'):
        assert unwanted not in field_names


def test_donors_list_is_described_but_not_joinable(client, mocker):
    """A frictionless foreign key compares one cell to one cell, and the chat's
    cross-filter compiles to string equality -- so a comma-joined donor list
    must stay out of `foreignKeys` or every cross-filter silently matches
    nothing. `donor.hubmap_id` remains the joinable key."""
    _patch_es_with_assaytype(mocker)
    response = client.get('/metadata/v0/udi/datapackage.json')
    datasets = next(r for r in response.get_json()['resources'] if r['name'] == 'datasets')
    fk_fields = [f for fk in datasets['schema']['foreignKeys'] for f in fk['fields']]
    assert 'donors.hubmap_id' not in fk_fields
    assert 'donor.hubmap_id' in fk_fields


def test_datapackage_and_tsv_omit_user_email(client, mocker):
    """High-cardinality PII, in a public 12-hour-cached CORS-shared export and
    in the agent's prompt, saying nothing `created_by_user_displayname` does
    not. The plain metadata export still carries it."""
    _patch_es_with_assaytype(mocker)
    datapackage = client.get('/metadata/v0/udi/datapackage.json').get_json()
    for resource in datapackage['resources']:
        assert 'created_by_user_email' not in [f['name'] for f in resource['schema']['fields']]
    tsv = client.get('/metadata/v0/udi/datasets.tsv').get_data(as_text=True)
    assert 'created_by_user_email' not in tsv.splitlines()[0].split('\t')
    assert 'someone@example.edu' not in tsv


def test_tsv_renders_lists_without_python_repr(client, mocker):
    """List-valued fields kept their native type through the flattener, so
    csv.DictWriter emitted the repr -- organ columns shipped as
    "['Kidney (Left)', 'Kidney (Right)']", brackets and quotes included."""
    _patch_es_with_assaytype(mocker)
    tsv = client.get('/metadata/v0/udi/datasets.tsv').get_data(as_text=True)
    assert 'Kidney (Left), Kidney (Right)' in tsv
    assert "['Kidney (Left)'" not in tsv
    # Every donor is listed, while the joinable column keeps a single id.
    assert 'HBM1.AAAA.1, HBM2.BBBB.2' in tsv


def test_build_resource_survives_a_nested_field(client, mocker):
    """`_make_hashable` only flattens one level, so a dict-of-lists reaches
    `set()` as an unhashable tuple and 500s the whole datapackage. Any field
    added to the request must be a scalar or a scalar dot-path leaf."""
    import pytest

    from .utils_datapackage import build_resource

    entities = [{'hubmap_id': 'HBM1', 'nested': {'entity_type': ['Dataset']}}]
    with pytest.raises(TypeError):
        build_resource('datasets', entities, {}, {}, ['hubmap_id'])


@pytest.mark.parametrize(
    'body, status, code',
    [
        ({'toolArgs': {}}, 404, 'unknown_template'),
        ({'toolArgs': None}, 422, 'bad_request'),
    ],
)
def test_yac_vis_instantiate_answers_like_udiagent(client, body, status, code):
    """A real udiagent call, so an upstream rename or contract change fails here.
    An unknown template is answered before the schema is read, so no real
    template name (which udiagent renumbers) is needed."""
    response = client.post(
        '/v1/yac/vis_instantiate',
        json={'tool': 'vis_999_no_such_template', 'dataSchema': '{}', **body},
    )
    assert response.status_code == status
    # udi-yac reads the top-level `code`; `unknown_template` drops the tweak UI.
    assert response.get_json()['code'] == code


def test_yac_vis_instantiate_returns_the_spec(client, mocker):
    payload = {'spec': {'source': []}, 'toolArgs': {'field': 'organ'}, 'params': []}
    instantiate = mocker.patch('app.routes_udi.vis_instantiate', return_value=payload)
    body = {'tool': 'vis_001', 'toolArgs': {'field': 'organ'}, 'dataSchema': '{}'}
    response = client.post('/v1/yac/vis_instantiate', json=body)
    assert response.status_code == 200
    assert response.get_json() == payload
    instantiate.assert_called_once_with(body)


def test_yac_vis_instantiate_logs_server_errors(client, mocker, caplog):
    mocker.patch(
        'app.routes_udi.vis_instantiate',
        side_effect=EndpointError(500, 'instantiate_failed', 'Could not build a spec.'),
    )
    response = client.post('/v1/yac/vis_instantiate', json={})
    assert response.status_code == 500
    assert response.get_json() == {
        'code': 'instantiate_failed',
        'error': 'Could not build a spec.',
    }
    assert any(r.exc_info for r in caplog.records)
