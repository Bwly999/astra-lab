FROM python:3.12-slim-bookworm
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright HOME=/tmp
WORKDIR /opt/astra
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir --requirement requirements.txt \
    && python -m playwright install --with-deps chromium --only-shell \
    && chmod -R a+rX /ms-playwright
COPY LICENSE README.md pyproject.toml ./
COPY astra astra
COPY examples examples
RUN python -m pip install --no-cache-dir --no-deps . \
    && python -I -m astra verify
WORKDIR /tmp
USER 10001:10001
CMD ["python", "-I", "-m", "astra.worker"]
