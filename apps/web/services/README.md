# Services

HTTP client and React Query keys for backend integration.

## Usage (when API is ready)

```ts
import { apiFetch, queryKeys } from "@/services";
import { useQuery } from "@tanstack/react-query";

const { data } = useQuery({
  queryKey: queryKeys.inbox.support(),
  queryFn: () => apiFetch<InboxResponse>("/api/inbox/support"),
});
```

Set `NEXT_PUBLIC_API_BASE_URL` in the environment for non-relative requests.
