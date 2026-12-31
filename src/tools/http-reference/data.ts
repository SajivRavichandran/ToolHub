// Static HTTP reference data: status codes and common headers. No network.

export interface StatusCode {
  code: number;
  text: string;
  summary: string;
}

export interface HeaderInfo {
  name: string;
  direction: "Request" | "Response" | "Both";
  summary: string;
}

export const STATUS_CODES: StatusCode[] = [
  { code: 100, text: "Continue", summary: "Interim response; client should continue the request." },
  { code: 101, text: "Switching Protocols", summary: "Server is switching protocols as requested (e.g. WebSocket)." },
  { code: 200, text: "OK", summary: "Standard success response." },
  { code: 201, text: "Created", summary: "Request succeeded and a new resource was created." },
  { code: 202, text: "Accepted", summary: "Accepted for processing, but not yet completed." },
  { code: 204, text: "No Content", summary: "Success with no response body." },
  { code: 206, text: "Partial Content", summary: "Partial resource delivered (range request)." },
  { code: 301, text: "Moved Permanently", summary: "Resource permanently moved to a new URL." },
  { code: 302, text: "Found", summary: "Resource temporarily at a different URL." },
  { code: 303, text: "See Other", summary: "Retrieve the resource with a GET at another URL." },
  { code: 304, text: "Not Modified", summary: "Cached copy is still valid; no body sent." },
  { code: 307, text: "Temporary Redirect", summary: "Temporary redirect; method is preserved." },
  { code: 308, text: "Permanent Redirect", summary: "Permanent redirect; method is preserved." },
  { code: 400, text: "Bad Request", summary: "Malformed request syntax or invalid parameters." },
  { code: 401, text: "Unauthorized", summary: "Authentication required or failed." },
  { code: 403, text: "Forbidden", summary: "Authenticated but not allowed to access the resource." },
  { code: 404, text: "Not Found", summary: "The resource does not exist." },
  { code: 405, text: "Method Not Allowed", summary: "HTTP method not supported for this resource." },
  { code: 406, text: "Not Acceptable", summary: "Cannot produce a response matching Accept headers." },
  { code: 409, text: "Conflict", summary: "Request conflicts with the current resource state." },
  { code: 410, text: "Gone", summary: "Resource permanently removed." },
  { code: 415, text: "Unsupported Media Type", summary: "Request body media type is not supported." },
  { code: 418, text: "I'm a teapot", summary: "Easter-egg status from RFC 2324." },
  { code: 422, text: "Unprocessable Entity", summary: "Well-formed but semantically invalid (validation)." },
  { code: 429, text: "Too Many Requests", summary: "Rate limit exceeded; see Retry-After." },
  { code: 500, text: "Internal Server Error", summary: "Generic server error." },
  { code: 501, text: "Not Implemented", summary: "Server does not support the functionality." },
  { code: 502, text: "Bad Gateway", summary: "Invalid response from an upstream server." },
  { code: 503, text: "Service Unavailable", summary: "Server temporarily overloaded or down." },
  { code: 504, text: "Gateway Timeout", summary: "Upstream server did not respond in time." },
];

export const HEADERS: HeaderInfo[] = [
  { name: "Accept", direction: "Request", summary: "Media types the client can process." },
  { name: "Accept-Encoding", direction: "Request", summary: "Content encodings (gzip, br) the client accepts." },
  { name: "Authorization", direction: "Request", summary: "Credentials for authenticating the client (e.g. Bearer token)." },
  { name: "Cache-Control", direction: "Both", summary: "Caching directives for requests and responses." },
  { name: "Content-Type", direction: "Both", summary: "Media type of the body (e.g. application/json)." },
  { name: "Content-Length", direction: "Both", summary: "Size of the body in bytes." },
  { name: "Content-Encoding", direction: "Response", summary: "Encoding applied to the body (gzip, br)." },
  { name: "Cookie", direction: "Request", summary: "Stored cookies sent back to the server." },
  { name: "Set-Cookie", direction: "Response", summary: "Server instructs the client to store a cookie." },
  { name: "ETag", direction: "Response", summary: "Opaque validator for cache revalidation." },
  { name: "If-None-Match", direction: "Request", summary: "Conditional request based on an ETag." },
  { name: "Host", direction: "Request", summary: "Target host and port of the request." },
  { name: "Location", direction: "Response", summary: "Target URL for redirects or created resources." },
  { name: "Origin", direction: "Request", summary: "Origin that initiated the request (CORS)." },
  { name: "Access-Control-Allow-Origin", direction: "Response", summary: "Origins allowed to read the response (CORS)." },
  { name: "Referer", direction: "Request", summary: "URL of the page that made the request." },
  { name: "Retry-After", direction: "Response", summary: "When to retry after 429/503." },
  { name: "User-Agent", direction: "Request", summary: "Client software making the request." },
  { name: "WWW-Authenticate", direction: "Response", summary: "Authentication scheme for a 401 response." },
  { name: "X-Forwarded-For", direction: "Request", summary: "Original client IP through proxies." },
];

export function statusClass(code: number): string {
  if (code < 200) return "Informational";
  if (code < 300) return "Success";
  if (code < 400) return "Redirection";
  if (code < 500) return "Client Error";
  return "Server Error";
}
