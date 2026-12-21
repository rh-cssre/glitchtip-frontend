import { computed, effect, inject, Injectable, signal } from "@angular/core";
import { OrganizationsService } from "../api/organizations.service";
import { apiResource } from "../shared/api/api-resource-factory";

export type LogResourceType = "service" | "environment" | "host";

export interface LogsParams {
  orgSlug: string;
  cursor?: string;
  level?: string[];
  service?: string;
  environment?: string;
  host?: string;
  query?: string;
  project?: string[];
  start?: string;
  end?: string;
}

@Injectable()
export class LogsService {
  private organizationsService = inject(OrganizationsService);
  params = signal<LogsParams | undefined>(undefined);

  // Track accumulated logs for "load more"
  #accumulatedLogs = signal<any[]>([]);
  #isLoadingMore = signal(false);
  #initialHitCount = signal<string | undefined>(undefined);

  #logsResource = apiResource.paginated(this.params, (params) => ({
    url: "/api/0/organizations/{organization_id_or_slug}/logs/",
    options: {
      params: {
        path: this.organizationsService.orgPath(params.orgSlug),
        query: {
          cursor: params.cursor,
          level: params.level,
          service: params.service,
          environment: params.environment,
          host: params.host,
          query: params.query,
          project: params.project?.map(Number),
          start: params.start,
          end: params.end,
          limit: 200,
        },
      },
    },
  }));

  #orgSlug = computed(() => this.params()?.orgSlug);
  #resourceNames(resourceType: LogResourceType) {
    const resource = apiResource(this.#orgSlug, (orgSlug) => ({
      url: "/api/0/organizations/{organization_id_or_slug}/logs/resources/",
      options: {
        params: {
          path: this.organizationsService.orgPath(orgSlug),
          query: { resource_type: resourceType },
        },
      },
    }));
    // Undefined while loading; a failed request counts as no options.
    return computed(() =>
      resource.error() ? [] : resource.value()?.map(({ name }) => name),
    );
  }
  services = this.#resourceNames("service");
  environments = this.#resourceNames("environment");
  hosts = this.#resourceNames("host");

  constructor() {
    // When resource loads, handle accumulation
    effect(() => {
      // .value() throws in the error state, which would abort this effect.
      if (this.#logsResource.error()) {
        this.#isLoadingMore.set(false);
        return;
      }
      const result = this.#logsResource.value();
      const data = result?.data;
      if (!data) return;

      const params = this.params();
      if (params?.cursor) {
        // Loading more - append to existing
        this.#accumulatedLogs.update((prev) => [...prev, ...data]);
      } else {
        // Fresh load - replace and capture hit count
        this.#accumulatedLogs.set(data);
        const count = this.paginator()?.count;
        if (count) {
          this.#initialHitCount.set(count);
        }
      }
      this.#isLoadingMore.set(false);
    });
  }

  // Expose accumulated logs
  logs = computed(() => this.#accumulatedLogs());
  errors = computed(() => this.#logsResource.serverError()?.detail);
  hasError = computed(() => !!this.#logsResource.serverError());
  isLoading = computed(
    () => this.#logsResource.isLoading() && !this.#isLoadingMore(),
  );
  isLoadingMore = computed(() => this.#isLoadingMore());
  initialLoadComplete = computed(
    () => this.#logsResource.hasValue() || this.hasError(),
  );

  // Pagination
  paginator = computed(() => this.#logsResource.paginator());
  hasNextPage = computed(() => this.paginator()?.hasNextPage ?? false);
  hitCount = computed(() => this.#initialHitCount() ?? this.paginator()?.count);

  loadMore() {
    const nextParams = this.paginator()?.nextPageParams;
    const cursor = nextParams?.cursor?.[0];
    if (!cursor) return;

    const currentParams = this.params();
    if (!currentParams) return;

    this.#isLoadingMore.set(true);
    this.params.set({
      ...currentParams,
      cursor,
    });
  }

  // Reset the cached hit count on filter change; rows are intentionally NOT
  // cleared so gt-loading-overlay can dim them until the new page replaces them.
  resetHitCount() {
    this.#initialHitCount.set(undefined);
  }
}
