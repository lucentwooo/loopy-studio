-- Only Meta and Shopify are verified and used. Other connectors and custom MCP servers are stored, not connected.
UPDATE connectors SET status='saved' WHERE status='connected' AND id NOT IN ('meta', 'shopify');
