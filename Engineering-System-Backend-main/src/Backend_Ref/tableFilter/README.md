# Table Filter API

## Endpoints

### GET `/api/table/:columnName/suggestions`
Query params:
- `search` (optional)
- `limit` (optional, default 10, max 50)

Returns distinct values for a column as JSON array:

```json
["Option 1", "Option 2", "Option 3"]
```

Rate limited to `10 requests / minute / IP` and returns HTTP `429` with `Retry-After` header when exceeded.

### GET `/api/table`
Accepts repeated query params per column:

`/api/table?status=ONGOING&status=STUDY&location=Cairo`

Returns:

```json
{
  "rows": [...],
  "total": 123
}
```

## Indexing
The `Project` model now includes indexes on:
- `name`
- `code`
- `location`
- `contractingParty`
- `status`

These indexes speed up distinct lookups and filtered reads used by the table filter endpoints.
