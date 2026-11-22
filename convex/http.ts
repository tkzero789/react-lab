import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./auth";
import { handleMcp, rejectMcpMethod } from "./mcp/http";
import {
  authorizationServerMetadata,
  authorize,
  preflight,
  protectedResourceMetadata,
  register,
  token,
} from "./mcp/oauthHttp";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth);

http.route({ path: "/mcp", method: "POST", handler: handleMcp });
http.route({ path: "/mcp", method: "GET", handler: rejectMcpMethod });
http.route({ path: "/mcp", method: "DELETE", handler: rejectMcpMethod });

/* Clients try the path with the resource name first, then the root path */
for (const path of [
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-protected-resource/mcp",
]) {
  http.route({ path, method: "GET", handler: protectedResourceMetadata });
}
for (const path of [
  "/.well-known/oauth-authorization-server",
  "/.well-known/oauth-authorization-server/mcp",
]) {
  http.route({ path, method: "GET", handler: authorizationServerMetadata });
}
http.route({ path: "/oauth/register", method: "POST", handler: register });
http.route({ path: "/oauth/authorize", method: "GET", handler: authorize });
http.route({ path: "/oauth/token", method: "POST", handler: token });

for (const path of [
  "/mcp",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-protected-resource/mcp",
  "/.well-known/oauth-authorization-server",
  "/.well-known/oauth-authorization-server/mcp",
  "/oauth/register",
  "/oauth/token",
]) {
  http.route({ path, method: "OPTIONS", handler: preflight });
}

export default http;
