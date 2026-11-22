import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./auth";
import { handleMcp, rejectMcpMethod } from "./mcp/http";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth);

http.route({ path: "/mcp", method: "POST", handler: handleMcp });
http.route({ path: "/mcp", method: "GET", handler: rejectMcpMethod });
http.route({ path: "/mcp", method: "DELETE", handler: rejectMcpMethod });

export default http;
