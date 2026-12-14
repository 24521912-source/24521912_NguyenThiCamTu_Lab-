# Synthetic audit fixture

Small fake front-end used only by the MCP audit server tests. All credentials are fake.
Tests copy this folder to a temporary directory and add `.env` files there at runtime, so no
environment file is ever committed.
