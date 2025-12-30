# MCP Configuration для ConsentPro

## ⚠️ ВАЖНО: Только облачный MCP!

**Мы используем ТОЛЬКО облачный Supabase MCP, НЕ локальный!**

### Правильная конфигурация MCP

```json
{
  "mcpServers": {
    "supabase": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://mcp.supabase.com/mcp?project_ref=kwsemmjflvsjfehaxnle"],
      "disabled": false,
      "autoApprove": [
        "list_tables",
        "describe_table",
        "execute_sql"
      ]
    }
  }
}
```

### Что НЕ используем:

❌ Локальные MCP серверы  
❌ uvx команды  
❌ @supabase/mcp-server пакеты  
❌ Локальные установки  

### Что используем:

✅ Облачный Supabase MCP  
✅ mcp-remote для подключения  
✅ Прямой URL к облачному сервису  
✅ npx для запуска mcp-remote  

### Project Reference:
- **Project ID:** kwsemmjflvsjfehaxnle
- **URL:** https://kwsemmjflvsjfehaxnle.supabase.co
- **MCP Endpoint:** https://mcp.supabase.com/mcp?project_ref=kwsemmjflvsjfehaxnle

## Принцип работы

1. npx загружает mcp-remote
2. mcp-remote подключается к облачному Supabase MCP
3. Все операции выполняются через облачный сервис
4. Никаких локальных зависимостей не требуется