import { BreakpointObserver, Breakpoints } from "@angular/cdk/layout";
import {
  Component,
  ChangeDetectionStrategy,
  inject,
  input,
  effect,
  computed,
  OnInit,
  OnDestroy,
  signal,
  ViewChild,
} from "@angular/core";
import { DatePipe, DecimalPipe } from "@angular/common";
import { FormControl, FormGroup } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatDialog } from "@angular/material/dialog";
import { MatIconModule } from "@angular/material/icon";
import { MatSelectChange } from "@angular/material/select";
import { MatTable, MatTableModule } from "@angular/material/table";
import { Router, ActivatedRoute, RouterLink } from "@angular/router";
import { IssuesService } from "../issues.service";
import { SettingsService } from "src/app/api/settings.service";
import { IssueStatus } from "../interfaces";
import { DaysAgoPipe, DaysOldPipe } from "../../shared/days-ago.pipe";
import { IssueZeroStatesComponent } from "../issue-zero-states/issue-zero-states.component";
import { DataFilterBarComponent } from "../../list-elements/data-filter-bar/data-filter-bar.component";
import { OrganizationsService } from "src/app/api/organizations.service";
import { MatCardModule } from "@angular/material/card";
import { MatButtonToggleModule } from "@angular/material/button-toggle";
import {
  stringArrAttribute,
  stringAttribute,
} from "src/app/shared/shared.utils";
import { ConfirmDialogComponent } from "src/app/shared/confirm-dialog/confirm-dialog.component";
import { LoadingOverlayComponent } from "src/app/shared/loading-overlay/loading-overlay.component";
import { EnvironmentsService } from "src/app/api/environments.service";
import { ListAppBar } from "src/app/list-elements/list-app-bar/list-app-bar";
import { IssueChart } from "./charts/issue-chart";
import { PaginationButtons } from "src/app/list-elements/pagination-buttons/pagination-buttons";
import { toSignal } from "@angular/core/rxjs-interop";
import { MatMenuModule } from "@angular/material/menu";
import {
  SearchHelpConfig,
  TREND_MEDIA_QUERY,
} from "../../list-elements/data-filter-bar/data-filter-bar.component";
import { StatusPillComponent } from "src/app/shared/status-pill/status-pill.component";
import { ISSUE_STATUS } from "../issue-status";
import { termValues } from "../search-terms";
import { AssigneePickerComponent } from "src/app/shared/assignee-picker/assignee-picker";
import {
  AssigneeChoice,
  assigneeLabel,
} from "src/app/shared/assignee-picker/assignee-options.service";
import { AssigneeFilterComponent } from "./assignee-filter/assignee-filter";
import {
  assignedFilter,
  assignedValueFor,
  withAssignedFilter,
} from "../assignee-query";
import { IssueActor } from "../interfaces";

/** What the list searches when the URL has no query. */
const DEFAULT_QUERY = "is:unresolved";

@Component({
  templateUrl: "./issues-page.html",
  styleUrls: ["./issues-page.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    StatusPillComponent,
    MatTableModule,
    DataFilterBarComponent,
    MatCheckboxModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    LoadingOverlayComponent,
    RouterLink,
    IssueZeroStatesComponent,
    DatePipe,
    DecimalPipe,
    DaysAgoPipe,
    DaysOldPipe,
    ListAppBar,
    IssueChart,
    MatButtonToggleModule,
    PaginationButtons,
    AssigneePickerComponent,
    AssigneeFilterComponent,
  ],
  providers: [IssuesService],
})
export class IssuesPage implements OnInit, OnDestroy {
  dialog = inject(MatDialog);
  protected service = inject(IssuesService);
  protected router = inject(Router);
  protected route = inject(ActivatedRoute);
  protected breakPointObserver = inject(BreakpointObserver);
  private organizationsService = inject(OrganizationsService);
  private settingsService = inject(SettingsService);
  #environmentsService = inject(EnvironmentsService);
  @ViewChild(MatTable) table?: MatTable<any>;

  orgSlug = input.required<string>({ alias: "org-slug" });
  cursor = input(undefined, { transform: stringAttribute });
  query = input(undefined, { transform: stringAttribute });
  start = input(undefined, { transform: stringAttribute });
  end = input(undefined, { transform: stringAttribute });
  sort = input(undefined, { transform: stringAttribute });
  projects = input([], { alias: "project", transform: stringArrAttribute });
  environment = input(undefined, { transform: stringAttribute });
  // Bulk actions send the same query the list shows, or they hit every status
  listQuery = computed(() => this.query() ?? DEFAULT_QUERY);
  readonly filtersActive = computed(() => !!this.environment());
  // When the search's ✕ shows, so the empty state offers the same clear.
  readonly searchClearable = computed(
    () => this.listQuery().trim() !== "" || this.filtersActive(),
  );
  /** Someone searched or filtered, beyond the default list. */
  readonly narrowed = computed(
    () =>
      !["", DEFAULT_QUERY].includes(this.listQuery().trim()) ||
      this.filtersActive(),
  );

  paginator = this.service.paginator;
  loading = this.service.loading;
  initialLoad = this.service.initialLoad;
  initialLoadComplete = this.service.initialLoadComplete;
  form = new FormGroup({
    query: new FormControl(""),
  });
  sortForm = new FormGroup({
    sort: new FormControl({
      value: "",
      disabled: true,
    }),
  });
  environmentForm = new FormGroup({
    environment: new FormControl(""),
  });
  dateForm = new FormGroup({
    startDate: new FormControl<Date | string>(""),
    endDate: new FormControl<Date | string>(""),
  });

  issues = this.service.issuesWithSelected;

  areAllSelected = this.service.areAllSelected;
  multipleProjectIssuesSelected = computed(() => {
    let selectedProjects = this.issues()
      .filter((issue) => issue.isSelected)
      .map((issue) => issue.project.id);
    let selectedProjectsSet = new Set(selectedProjects);
    return selectedProjectsSet.size > 1;
  });

  allColumns = ["select", "title", "trend", "events"];
  xSmallScreenColumns = ["select", "title"];
  mediumScreenColumns = ["select", "title", "events"];
  isLargeScreen = signal(true);
  displayedColumns = signal(this.allColumns);
  readonly assigneeLabel = assigneeLabel;
  readonly assigneeFilter = computed(() => assignedFilter(this.listQuery()));
  readonly statusOf = (status: IssueStatus) => ISSUE_STATUS[status];
  // Statuses the search already names (is:resolved), so rows don't repeat them
  private readonly queriedStatuses = computed(
    () => new Set(termValues(this.listQuery(), "is")),
  );
  /** A row says its status only when it isn't unresolved and the search doesn't already. */
  readonly showStatus = (status: IssueStatus) =>
    status !== "unresolved" && !this.queriedStatuses().has(status);
  private lastClickedIssueId = signal<string | null>(null);
  // The trend chart has a fixed width, so it needs room beyond the sidebar.
  private readonly roomForTrend = toSignal(
    this.breakPointObserver.observe(TREND_MEDIA_QUERY),
  );
  breakPointSignal = toSignal(
    this.breakPointObserver.observe([
      Breakpoints.Medium,
      Breakpoints.Small,
      Breakpoints.XSmall,
    ]),
  );
  statsPeriod = this.service.statsPeriod;
  statsChartDataFrame = this.service.statsChartDataFrame;
  issueStatsLoading = this.service.issueStatsLoading;
  serverTimeZone = this.settingsService.serverTimeZone;
  thereAreSelectedIssues = this.service.thereAreSelectedIssues;
  allResultsSelected = this.service.allResultsSelected;
  numberOfSelectedIssues = this.service.numberOfSelectedIssues;
  activeOrganizationProjects =
    this.organizationsService.activeOrganizationProjects;
  activeOrganization = this.organizationsService.activeOrganization;
  // errors = this.service.errors;
  sorts = [
    { param: "-last_seen", display: $localize`Last Seen` },
    { param: "first_seen", display: $localize`First Seen` },
    { param: "-count", display: $localize`Most Frequent` },
    { param: "count", display: $localize`Least Frequent` },
    { param: "-priority", display: $localize`Highest Priority` },
    { param: "priority", display: $localize`Lowest Priority` },
  ];

  readonly searchHelp: SearchHelpConfig = {
    heading: $localize`Search syntax`,
    sections: [
      {
        title: $localize`Status`,
        examples: ["is:unresolved", "is:resolved", "is:ignored"],
        mutuallyExclusive: true,
      },
      {
        title: $localize`Level`,
        examples: [
          "level:fatal",
          "level:error",
          "level:warning",
          "level:info",
          "level:debug",
          "level:sample",
        ],
        mutuallyExclusive: true,
      },
      {
        title: $localize`Assignee`,
        examples: ["assigned:me", "assigned:my_teams", "assigned:none"],
        samples: ["assigned:#team", "assigned:email"],
        mutuallyExclusive: true,
      },
      {
        title: $localize`Tags`,
        samples: ["key:value"],
        note: $localize`Any tag works, e.g. environment:production or release:v1.2.0. One value per key.`,
      },
      {
        title: $localize`Text (must come last)`,
        samples: ["word", "prefix*"],
        note: $localize`Whole words by default. Add * for a prefix match. Anything after the first plain word becomes part of the text search, so put filters first.`,
      },
    ],
    footer: $localize`Tokens combine with a space (AND). There is no OR.`,
  };

  /**
   * Corresponds to project picker/header nav/project IDs in the URL
   * If the count is zero, we show issues from all projects
   */
  appliedProjectCount = computed(() => this.projects().length);

  showBulkSelectProject = computed(() => {
    const searchHits = this.paginator()?.hits;

    const hits = searchHits && this.numberOfSelectedIssues() < searchHits;
    if (this.areAllSelected() && hits) {
      return true;
    }
    return false;
  });

  availableEnvironments = computed(() =>
    this.#environmentsService.environmentNames(),
  );

  constructor() {
    effect(() => {
      this.service.updateParams({
        orgSlug: this.orgSlug(),
        cursor: this.cursor(),
        query: this.listQuery(),
        start: this.start(),
        end: this.end(),
        sort: this.sort(),
        project: this.projects(),
        environment: this.environment(),
      });
    });
    effect(() => {
      const projects = this.projects();
      if (projects.length == 1) {
        const project = this.activeOrganizationProjects().find(
          (proj) => proj.id === projects[0],
        );
        if (project?.slug) {
          this.#environmentsService.projectSlug.set(project.slug);
        } else {
          this.#environmentsService.projectSlug.set(null);
        }
      } else {
        this.#environmentsService.projectSlug.set(null);
      }
    });
    effect(() =>
      this.issues().length === 0
        ? this.sortForm.controls.sort.disable()
        : this.sortForm.controls.sort.enable(),
    );
    effect(() =>
      this.availableEnvironments().length === 0
        ? this.environmentForm.controls.environment.disable()
        : this.environmentForm.controls.environment.enable(),
    );
    /**
     * When changing from one project to another, see if there is an environment
     * in the URL. If it doesn't match a project environment, reset the URL.
     */
    effect(() => {
      const project = this.projects();
      const environment = this.environment();
      const environments = this.availableEnvironments();
      if (
        project.length &&
        this.#environmentsService.hasValue() &&
        environment &&
        !environments.includes(environment)
      ) {
        this.environmentForm.setValue({ environment: null });
        this.router.navigate([], {
          queryParams: { environment: null },
          queryParamsHandling: "merge",
        });
      }
    });
    effect(() => {
      this.form.setValue({ query: this.listQuery() });
    });
    effect(() => {
      const sort = this.sort();
      this.sortForm.setValue({
        sort: sort ?? "-last_seen",
      });
    });
    effect(() => {
      const environment = this.environment();
      this.environmentForm.setValue({
        environment: environment ?? "",
      });
    });
    // Ensure sticky headers stay properly aligned
    // After showing/hiding headers based on whether or
    // not there are issue query results
    effect(() => {
      this.issues();
      if (this.table) {
        this.table.updateStickyHeaderRowStyles();
      }
    });
    effect(() => {
      const breakPointResult = this.breakPointSignal();
      if (breakPointResult?.matches) {
        this.displayedColumns.set(
          this.roomForTrend()?.matches
            ? this.allColumns
            : this.mediumScreenColumns,
        );
        if (breakPointResult.breakpoints[Breakpoints.XSmall]) {
          this.displayedColumns.set(this.xSmallScreenColumns);
        }
        this.isLargeScreen.set(false);
      } else {
        this.displayedColumns.set(this.allColumns);
        this.isLargeScreen.set(true);
      }
    });
  }

  ngOnInit(): void {
    this.#environmentsService.reload();
  }

  ngOnDestroy(): void {
    this.#environmentsService.projectSlug.set(null);
  }

  trackIssues(index: number, issue: { id: string }): string {
    return issue.id;
  }

  searchSubmit() {
    this.router.navigate([], {
      queryParams: {
        query: this.form.value.query,
        cursor: null,
      },
      queryParamsHandling: "merge",
    });
  }

  updateStatus(status: IssueStatus) {
    const allResultsSelected = this.allResultsSelected();
    const orgSlug = this.orgSlug();
    if (orgSlug) {
      if (allResultsSelected) {
        this.service.bulkUpdateStatus(
          status,
          orgSlug,
          this.projects(),
          this.listQuery(),
          this.start(),
          this.end(),
          this.environment(),
        );
      } else {
        this.service.updateStatusByIssueId(orgSlug, status);
      }
    }
  }

  assignSelected(choice: AssigneeChoice) {
    const orgSlug = this.orgSlug();
    if (!orgSlug) return;
    this.service.assign(
      orgSlug,
      choice,
      this.allResultsSelected()
        ? {
            projectIds: this.projects(),
            query: this.listQuery(),
            start: this.start(),
            end: this.end(),
            environment: this.environment(),
          }
        : undefined,
    );
  }

  mergeSelectedIssues() {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: $localize`Merge issues?`,
        message: $localize`This action will merge your selected issues into a single issue.`,
        confirmText: $localize`Merge`,
        destructive: false,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      const orgSlug = this.orgSlug();
      if (confirmed && orgSlug) {
        this.service.updateStatusByIssueId(orgSlug, "merge");
      }
    });
  }

  deleteSelectedIssues() {
    const allResultsSelected = this.allResultsSelected();
    const count = allResultsSelected
      ? (this.paginator()?.hits ?? this.numberOfSelectedIssues())
      : this.numberOfSelectedIssues();

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: $localize`Delete issues?`,
        message: $localize`Are you sure you want to delete ${count} issue(s)? You will permanently lose these issues and all associated events.`,
        confirmText: $localize`Delete`,
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      const orgSlug = this.orgSlug();
      if (confirmed && orgSlug) {
        if (allResultsSelected) {
          this.service.bulkDeleteIssues(
            orgSlug,
            this.projects(),
            this.listQuery(),
            this.start(),
            this.end(),
            this.environment(),
          );
        } else {
          this.service.deleteIssuesByIds(orgSlug);
        }
      }
    });
  }

  toggleCheck(event: MouseEvent, issueId: number) {
    event.preventDefault();
    const issueIdStr = issueId.toString();

    if (event.shiftKey && this.lastClickedIssueId() !== null) {
      const issues = this.issues();
      const lastIndex = issues.findIndex(
        (i) => i.id.toString() === this.lastClickedIssueId(),
      );
      const currentIndex = issues.findIndex(
        (i) => i.id.toString() === issueIdStr,
      );

      if (lastIndex !== -1 && currentIndex !== -1) {
        const start = Math.min(lastIndex, currentIndex);
        const end = Math.max(lastIndex, currentIndex);
        const idsInRange = issues
          .slice(start, end + 1)
          .map((i) => i.id.toString());
        if (issues[currentIndex].isSelected) {
          this.service.deselectRange(idsInRange);
        } else {
          this.service.selectRange(idsInRange);
        }
      } else {
        this.service.toggleSelectOne(issueIdStr);
      }
    } else {
      this.service.toggleSelectOne(issueIdStr);
    }

    this.lastClickedIssueId.set(issueIdStr);
  }

  toggleSelectAllOnPage() {
    this.service.toggleSelectAllOnPage();
  }

  selectAllResults() {
    this.service.selectAllResults();
  }

  clearSelectAllResults() {
    this.service.cancelAllResultsSelection();
  }

  sortByChanged(event: MatSelectChange) {
    this.router.navigate([], {
      queryParams: { cursor: null, sort: event.value },
      queryParamsHandling: "merge",
    });
  }

  linkLabel(actor: IssueActor) {
    return $localize`Show issues assigned to ${assigneeLabel(actor)}`;
  }

  /** The current query narrowed to one assignee, for the caption links. */
  assigneeQuery(actor: IssueActor) {
    return withAssignedFilter(this.listQuery(), assignedValueFor(actor));
  }

  filterByAssignee(value: string | null) {
    // From the search box, so text typed there but not yet submitted is kept.
    const query = withAssignedFilter(
      this.form.value.query ?? this.listQuery(),
      value,
    );
    this.form.patchValue({ query });
    this.router.navigate([], {
      queryParams: { query, cursor: null },
      queryParamsHandling: "merge",
    });
  }

  // The band's own filters; project and time range belong to the top app bar.
  clearFilters() {
    this.form.setValue({ query: "" });
    // An empty query, not none: none means the is:unresolved default.
    this.router.navigate([], {
      queryParams: { query: "", environment: null, cursor: null },
      queryParamsHandling: "merge",
    });
  }

  filterByEnvironment(event: MatSelectChange) {
    this.router.navigate([], {
      queryParams: { cursor: null, environment: event.value },
      queryParamsHandling: "merge",
    });
  }

  toggleStatsPeriod(period: "24h" | "14d") {
    this.statsPeriod.set(period);
  }
}
