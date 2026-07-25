"""Lightweight HTTP client wrapper using httpx.AsyncClient.

Provides a reusable `HttpClient` class for performing async HTTP calls.
This wrapper centralizes timeout and default header configuration and
exposes simple `get` and `post` methods returning `httpx.Response`.
"""
from typing import Any, Dict, Optional

import httpx


class HttpClient:
    """Reusable HTTP client wrapper around httpx.AsyncClient.

    Args:
        timeout: Default request timeout in seconds.
        headers: Default headers to apply to each request.
    """

    def __init__(
        self,
        timeout: float = 10.0,
        headers: Optional[Dict[str, str]] = None,
    ) -> None:
        default_headers = {
            "Accept": "application/json",
            "Content-Type": "application/json",
        }
        if headers:
            default_headers.update(headers)

        # Configure httpx AsyncClient with timeout and default headers
        self._client = httpx.AsyncClient(
            timeout=httpx.Timeout(timeout),
            headers=default_headers,
            follow_redirects=True,
        )

    async def get(
        self,
        url: str,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        timeout: Optional[float] = None,
    ) -> httpx.Response:
        """Perform an HTTP GET request and return the httpx.Response.

        The method accepts per-call params, headers and timeout which will
        override the client's defaults when provided.
        """
        request_timeout = httpx.Timeout(timeout) if timeout is not None else None
        response = await self._client.get(url, params=params, headers=headers, timeout=request_timeout)
        return response

    async def post(
        self,
        url: str,
        json: Optional[Any] = None,
        data: Optional[Any] = None,
        headers: Optional[Dict[str, str]] = None,
        timeout: Optional[float] = None,
    ) -> httpx.Response:
        """Perform an HTTP POST request with JSON or form data and return the response.

        Prefer passing `json=` for JSON payloads. Per-call headers and timeout
        can be provided to override defaults.
        """
        request_timeout = httpx.Timeout(timeout) if timeout is not None else None
        response = await self._client.post(url, json=json, data=data, headers=headers, timeout=request_timeout)
        return response

    async def close(self) -> None:
        """Close the underlying AsyncClient and release network resources."""
        await self._client.aclose()
