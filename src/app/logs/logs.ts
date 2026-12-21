import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
} from "@angular/core";
import { DatePipe, UpperCasePipe } from "@angular/common";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { MatTableModule } from "@angular/material/table";
import { MatTooltipModule } from "@angular/material/tooltip";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatSelectModule, MatSelectChange } from "@angular/material/select";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { LogResourceType, LogsService } from "./logs-state";
import { ListAppBar } from "../list-elements/list-app-bar/list-app-bar";
import { stringArrAttribute, stringAttribute } from "../shared/shared.utils";
import { EmptyStateComponent } from "../shared/empty-state/empty-state.component";
import { LoadingOverlayComponent } from "../shared/loading-overlay/loading-overlay.component";
import { FilterSearchComponent } from "../shared/filter-search/filter-search";
import { SelectGhostDirective } from "../shared/select-ghost.directive";

@Component({
  templateUrl: "./logs.html",
  styleUrls: ["./logs.scss"],
  imports: [
    SelectGhostDirective,
    DatePipe,
    UpperCasePipe,
    ListAppBar,
    MatTableModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    ReactiveFormsModule,
    EmptyStateComponent,
    LoadingOverlayComponent,
    FilterSearchComponent,
  ],
  providers: [LogsService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logs {
  protected service = inject(LogsService);
  protected router = inject(Router);

  orgSlug = input.required<string>({ alias: "org-slug" });
  cursor = input(undefined, { transform: stringAttribute });
  query = input(undefined, { transform: stringAttribute });
  start = input(undefined, { transform: stringAttribute });
  end = input(undefined, { transform: stringAttribute });
  level = input([], { transform: stringArrAttribute });
  service_ = input(undefined, {
    alias: "service",
    transform: stringAttribute,
  });
  environment = input(undefined, { transform: stringAttribute });
  host = input(undefined, { transform: stringAttribute });
  projects = input([], { alias: "project", transform: stringArrAttribute });

  displayedColumns = ["level", "timestamp", "service", "body"];
  logs = this.service.logs;
  errors = this.service.errors;
  isLoading = this.service.isLoading;
  isLoadingMore = this.service.isLoadingMore;
  initialLoadComplete = this.service.initialLoadComplete;
  hasNextPage = this.service.hasNextPage;
  hitCount = this.service.hitCount;

  readonly filtersActive = computed(
    () =>
      !!this.query() ||
      this.level().length > 0 ||
      !!this.service_() ||
      !!this.environment() ||
      !!this.host(),
  );

  searchForm = new FormGroup({
    query: new FormControl(""),
  });
  levelForm = new FormGroup({
    level: new FormControl<string[]>([]),
  });

  levelOptions = [
    { value: "trace", label: $localize`Trace` },
    { value: "debug", label: $localize`Debug` },
    { value: "info", label: $localize`Info` },
    { value: "warn", label: $localize`Warn` },
    { value: "error", label: $localize`Error` },
    { value: "fatal", label: $localize`Fatal` },
  ];

  resourceFilters = computed(() =>
    [
      this.#resourceFilter(
        "service",
        $localize`Service`,
        $localize`All services`,
        this.service_(),
        this.service.services(),
      ),
      this.#resourceFilter(
        "environment",
        $localize`Environment`,
        $localize`All environments`,
        this.environment(),
        this.service.environments(),
      ),
      this.#resourceFilter(
        "host",
        $localize`Host`,
        $localize`All hosts`,
        this.host(),
        this.service.hosts(),
      ),
    ].filter((filter) => filter.loading || filter.names.length > 0),
  );

  constructor() {
    // Reset the header hit count when filters change (not cursor).
    effect(() => {
      // Read all filter signals to track them
      this.query();
      this.start();
      this.end();
      this.level();
      this.service_();
      this.environment();
      this.host();
      this.projects();
      // Reset when any filter changes
      this.service.resetHitCount();
    });

    // Sync URL params to service
    effect(() =>
      this.service.params.set({
        orgSlug: this.orgSlug(),
        cursor: this.cursor(),
        query: this.query(),
        start: this.start(),
        end: this.end(),
        level: this.level().length ? this.level() : undefined,
        service: this.service_(),
        environment: this.environment(),
        host: this.host(),
        project: this.projects().length ? this.projects() : undefined,
      }),
    );

    // Sync URL params to form controls
    effect(() => {
      const query = this.query();
      this.searchForm.setValue({ query: query ?? "" });
    });
    effect(() => {
      const level = this.level();
      this.levelForm.setValue({ level: level ?? [] });
    });
  }

  #resourceFilter(
    param: LogResourceType,
    label: string,
    allLabel: string,
    value: string | undefined,
    options: string[] | undefined,
  ) {
    const names = options ?? [];
    return {
      param,
      label,
      allLabel,
      value: value ?? "",
      loading: !options,
      // A linked value can be missing from the recent names the API returns.
      names: value && !names.includes(value) ? [value, ...names] : names,
    };
  }

  loadMore() {
    this.service.loadMore();
  }

  searchSubmit() {
    this.router.navigate([], {
      queryParams: {
        query: this.searchForm.value.query || undefined,
        cursor: undefined,
      },
      queryParamsHandling: "merge",
    });
  }

  onLevelChange(event: MatSelectChange) {
    this.router.navigate([], {
      queryParams: {
        level: event.value?.length ? event.value : undefined,
        cursor: undefined,
      },
      queryParamsHandling: "merge",
    });
  }

  onResourceFilterChange(param: LogResourceType, value: string) {
    this.router.navigate([], {
      queryParams: {
        [param]: value || undefined,
        cursor: undefined,
      },
      queryParamsHandling: "merge",
    });
  }

  // The band's own filters; project and time range belong to the top app bar.
  clearFilters() {
    this.searchForm.setValue({ query: "" });
    this.router.navigate([], {
      queryParams: {
        query: undefined,
        level: undefined,
        service: undefined,
        environment: undefined,
        host: undefined,
        cursor: undefined,
      },
      queryParamsHandling: "merge",
    });
  }
}
