import logging
import re

from flask import Flask, session, render_template, redirect, request
from portal_visualization.client import ApiError
from werkzeug.middleware.proxy_fix import ProxyFix
from whitenoise import WhiteNoise

from . import (
    routes_main,
    routes_browse,
    routes_api,
    routes_udi,
    routes_file_based,
    routes_auth,
    routes_cells,
    routes_markdown,
    routes_notebooks,
    routes_workspaces,
    routes_cell_types,
    routes_scfind,
    routes_files,
    default_config,
)
from .flask_static_digest import FlaskStaticDigest

flask_static_digest = FlaskStaticDigest()


def render_react_error(code, title):
    return render_template(
        'base-pages/react-content.html', flask_data={'errorCode': code}, title=title
    ), code


def bad_request(e):
    """A 400 means the request to the API failed."""
    return render_react_error(400, 'Bad Request')


def not_found(e):
    """A 404 means Flask routing failed."""
    return render_react_error(404, 'Page Not Found')


def unauthorized(e):
    """A 401 probably means Globus credentials have expired."""
    # Go ahead and clear the flask session for the user.
    # Without this, the button still says "Logout", as if they were still logged in.
    # We check group membership on login, which is a distinct 401,
    # with its own template.
    session.clear()
    return render_react_error(401, 'Unauthorized')


def forbidden(e):
    return render_react_error(403, 'Forbidden')


def bad_gateway(e):
    """A 502 means an API could not be reached or returned an invalid response."""
    return render_react_error(502, 'Bad Gateway')


def service_unavailable(e):
    """A 503 means an API is temporarily unavailable."""
    return render_react_error(503, 'Service Unavailable')


def gateway_timeout(e):
    """A 504 means the API has timed out."""
    return render_react_error(504, 'Gateway Timeout')


def any_other_error(e):
    """
    In debug mode, we will still fall back to the interactive debugger.
    https://flask.palletsprojects.com/en/2.0.x/errorhandling/#unhandled-exceptions
    """
    return render_react_error(500, 'Internal Server Error')


def create_app(testing=False):
    app = Flask(__name__, instance_relative_config=True)
    app.config.from_object(default_config.DefaultConfig)
    if testing:
        app.config['TESTING'] = True
    else:
        # We should not load the gitignored app.conf during tests.
        app.config.from_pyfile('app.conf')

    # Trust X-Forwarded-* headers when running behind a reverse proxy. In dev,
    # the Vite dev server (port 5001) proxies non-asset requests to Flask;
    # without this, ``url_for(..., _external=True)`` would build redirects
    # targeting the upstream Flask port (5000) instead of the browser-facing
    # one, breaking OAuth login round-trips. In prod, the external gateway nginx
    # sits in front of gunicorn (one hop) and sets the same headers.
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_port=1, x_prefix=1)

    flask_static_digest.init_app(app)

    app.register_blueprint(routes_main.blueprint)
    app.register_blueprint(routes_browse.blueprint)
    app.register_blueprint(routes_api.blueprint)
    app.register_blueprint(routes_udi.blueprint)
    app.register_blueprint(routes_file_based.blueprint)
    app.register_blueprint(routes_cells.blueprint)
    app.register_blueprint(routes_auth.blueprint)
    app.register_blueprint(routes_markdown.blueprint)
    app.register_blueprint(routes_notebooks.blueprint)
    app.register_blueprint(routes_workspaces.blueprint)
    app.register_blueprint(routes_cell_types.blueprint)
    app.register_blueprint(routes_scfind.blueprint)
    app.register_blueprint(routes_files.blueprint)

    # Route Flask's app logger through gunicorn's handlers so server-side app
    # logs (scfind warming/timing, slow-query notes, errors) reach stdout and
    # thus CloudWatch in prod. The old base image wired this up for us; gunicorn
    # does not attach the Flask logger by default. Done before warming starts so
    # the warmer's logs (including early failures) are captured. No-op outside
    # gunicorn (dev/tests), where ``gunicorn.error`` has no handlers.
    gunicorn_logger = logging.getLogger('gunicorn.error')
    if gunicorn_logger.handlers:
        # portal-visualization's ApiClient logs to its own logger, not Flask's.
        for logger in (app.logger, logging.getLogger('portal_visualization')):
            logger.handlers = gunicorn_logger.handlers
            logger.setLevel(gunicorn_logger.level)

    # Pre-build the scfind cell type mappings in the background so the first user
    # to open cell-type pages does not wait tens of seconds for them to build.
    routes_scfind.warm_scfind_caches(app)

    error_handlers = {
        400: bad_request,
        401: unauthorized,
        403: forbidden,
        404: not_found,
        502: bad_gateway,
        503: service_unavailable,
        504: gateway_timeout,
        500: any_other_error,
    }
    for code, handler in error_handlers.items():
        app.register_error_handler(code, handler)
    # portal-visualization's ApiClient raises ApiError, not a werkzeug HTTPException,
    # so route it to the handler for its status.
    app.register_error_handler(
        ApiError, lambda e: error_handlers.get(e.status_code, any_other_error)(e)
    )

    # Credit to https://stackoverflow.com/a/40365514
    # for this way to redirect from slash-ending urls to plain.
    app.url_map.strict_slashes = False

    @app.before_request
    def clear_trailing():
        path = request.path
        query_wo_mark = request.query_string.decode()
        query_w_mark = f'?{query_wo_mark}' if query_wo_mark else ''
        if path.endswith('/') and path != '/':
            return redirect(path[:-1] + query_w_mark)

    @app.context_processor
    def inject_template_globals():
        return {
            'is_authenticated': session.get('is_authenticated'),
            'groups_token': session.get('groups_token'),
            'user_email': session.get('user_email'),
            'workspaces_token': session.get('workspaces_token'),
            'user_groups': session.get('user_groups'),
            # Lets base.html paint the dark background before the JS loads.
            # Iframe pages are embedded in other sites and always stay light.
            'theme_preference': 'light'
            if request.path.startswith('/iframe/')
            else request.cookies.get('portal_theme', 'light'),
        }

    @app.before_request
    def set_default_groups_token():
        if 'groups_token' not in session:
            session.update(
                groups_token='',
                user_email='',
                is_authenticated=False,
                workspaces_token='',
                user_groups=[],
            )

    return app


# Files whose name embeds a content hash (Vite emits ``main.<hash>.js`` etc.)
# can be cached forever; their URL changes when the content does.
_HASHED_ASSET = re.compile(r'\.[0-9A-Za-z_-]{8,}\.(?:js|css|woff2?|ttf|eot|svg)$')

app = create_app()

# Serve /static/* directly from the WSGI layer, replacing the nginx the old base
# image bundled. WhiteNoise serves precompressed .br/.gz siblings with
# ``Vary: Accept-Encoding`` and sets Cache-Control: short by default, immutable +
# far-future for content-hashed bundles under public/assets/. Wrapped outside
# ProxyFix so static requests skip it; dynamic requests fall through to Flask.
app.wsgi_app = WhiteNoise(
    app.wsgi_app,
    root=app.static_folder,
    prefix='static/',
    max_age=300,
    immutable_file_test=lambda path, url: bool(_HASHED_ASSET.search(url)),
)
