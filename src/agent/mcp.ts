const web_search_prime_mcp = process.env.OPENAI_API_KEY && {
    "type": "http" as const,
    "url": "https://open.bigmodel.cn/api/mcp/web_search_prime/mcp",
    "headers": {
        "Authorization": process.env.OPENAI_API_KEY
    }
};

const zai_mcp_server = process.env.OPENAI_API_KEY && {
    "type": "stdio" as const,
    "command": "npx",
    "args": [
        "-y",
        "@z_ai/mcp-server"
    ],
    "env": {
        "Z_AI_API_KEY": process.env.OPENAI_API_KEY,
        "Z_AI_MODE": "ZHIPU"
    }
};

export const mcpServers = {
    ...(web_search_prime_mcp && { "web-search-prime": web_search_prime_mcp }),
    ...(zai_mcp_server && { "zai-mcp-server": zai_mcp_server })
};