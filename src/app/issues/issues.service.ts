import {
  Injectable,
  computed,
  inject,
  resource,
  signal,
  untracked,
} from "@angular/core";
import { MatSnackBar } from "@angular/material/snack-bar";
import { ActivatedRoute, Router } from "@angular/router";
import { OrganizationsService } from "../api/organizations.service";
import { client } from "../shared/api/api";
import { StatefulService } from "../shared/stateful-service/signal-state.service";
import { getPaginationHeaders, getPaginator } from "../shared/pagination.utils";
import { keepPreviousValue } from "../shared/signal.utils";
import { IssueStatus, IssueStatusUpdate, StatsPeriod } from "./interfaces";
import { apiResource } from "../shared/api/api-resource-factory";
import { AssigneeChoice } from "../shared/assignee-picker/assignee-options.service";

export interface DataParams {
  orgSlug: string;
  cursor?: string;
  query?: string;
  start?: string;
  end?: string;
  sort?: string;
  project?: string[];
  environment?: string;
}

export interface IssuesState {
  selectedIssues: string[];
  allResultsSelected: boolean;
}

const initialState: IssuesState = {
  selectedIssues: [],
  allResultsSelected: false,
};

type AllowedSortKey =
  | "priority"
  | "first_seen"
  | "count"
  | "-last_seen"
  | "-count"
  | "-priority";

const allowedSortKeys = [
  "priority",
  "first_seen",
  "count",
  "-last_seen",
  "-count",
  "-priority",
] as const;

function isAllowedSortKey(key: string): key is AllowedSortKey {
  return (allowedSortKeys as readonly string[]).includes(key);
}

@Injectable()
export class IssuesService extends StatefulService<IssuesState> {
  private organizationsService = inject(OrganizationsService);
  private snackbar = inject(MatSnackBar);
  private router = inject(Router);
  protected route = inject(ActivatedRoute);
  private params = signal<DataParams | undefined>(undefined);

  statsPeriod = signal<StatsPeriod>("24h");

  private issuesResource = resource({
    params: () => ({ params: this.params() }),
    loader: async ({ params }) => {
      if (!params.params) {
        return undefined;
      }
      const sort: AllowedSortKey | undefined =
        params.params?.sort && isAllowedSortKey(params.params.sort)
          ? params.params.sort
          : undefined;
      const { error, data, response } = await client.GET(
        "/api/0/organizations/{organization_id_or_slug}/issues/",
        {
          params: {
            path: this.organizationsService.orgPath(params.params.orgSlug),
            query: {
              cursor: params.params.cursor,
              query: params.params.query,
              start: params.params.start,
              end: params.params.end,
              sort,
              project: params.params.project?.map((p) => parseInt(p)),
              environment: params.params.environment
                ? [params.params.environment]
                : undefined,
            },
          },
        },
      );
      if (error) {
        this.snackbar.open(
          $localize`There was an error when attempting to load issues.`,
        );
        // An error response has no pagination headers to read below.
        return undefined;
      }
      const pagination = getPaginationHeaders(response);
      if (
        response.headers.has("x-sentry-direct-hit") &&
        response.headers.get("x-sentry-direct-hit") === "1" &&
        data.length &&
        data[0].matchingEventId
      ) {
        const directHit = data[0];
        this.router.navigate(
          [directHit.id, "events", directHit.matchingEventId],
          {
            relativeTo: this.route,
            queryParams: { query: null },
            queryParamsHandling: "merge",
            replaceUrl: true, // so the browser back button works
          },
        );
      }
      return { data, pagination };
    },
  });
  loading = computed(() => this.issuesResource.isLoading());
  // Keep the last page visible during a reload so the table doesn't blank out.
  issues = keepPreviousValue(() => this.issuesResource.value()?.data);
  private issueStatsParams = computed(() => {
    const params = this.params();
    const issues = this.issues();
    const statsPeriod = this.statsPeriod();
    // An empty page has nothing to chart, and the endpoint rejects no ids.
    if (!params || !issues?.length) {
      return undefined;
    }
    return {
      issueIDs: issues.map((issue) => parseInt(issue.id)),
      orgSlug: params.orgSlug,
      statsPeriod,
    };
  });
  private issueStatsResource = apiResource(this.issueStatsParams, (params) => {
    const queryParams: any = {
      groups: params.issueIDs,
      statsPeriod: params.statsPeriod,
    };

    return {
      url: "/api/0/organizations/{organization_id_or_slug}/issues-stats/",
      options: {
        params: {
          path: this.organizationsService.orgPath(params.orgSlug),
          query: queryParams,
        },
      },
    };
  });
  // Array of timestamps across selected period
  // counting back from present. Used for empty chart state
  // and as basis for formatted chart data
  statsChartDataFrame = computed(() => {
    const period = this.statsPeriod();
    const count = this.statsPeriod() === "14d" ? 14 : 24;
    return Array.from({ length: count }, (_, i) => {
      const baseTimeRef = new Date();
      const interval = i + 1 - count;
      let utcTimestamp: number;
      if (period === "14d") {
        utcTimestamp = Date.UTC(
          baseTimeRef.getUTCFullYear(),
          baseTimeRef.getUTCMonth(),
          baseTimeRef.getUTCDate() + interval,
          0,
          0,
          0,
        );
      } else {
        utcTimestamp = Date.UTC(
          baseTimeRef.getUTCFullYear(),
          baseTimeRef.getUTCMonth(),
          baseTimeRef.getUTCDate(),
          baseTimeRef.getUTCHours() + interval,
          0,
          0,
        );
      }
      return {
        name: utcTimestamp.toString(),
        timestamp: utcTimestamp,
      };
    });
  });
  formattedStatsChartData = computed(() => {
    const statsResource = this.issueStatsResource.value();
    const frameArray = this.statsChartDataFrame();
    const period = this.statsPeriod();
    if (!statsResource) {
      return [];
    }
    return statsResource.map((issue) => {
      const stats = period in issue.stats ? issue.stats[period] : null;
      const mappedStats = new Map<number, number>(
        stats?.map(([ts, val]) => [ts, val]),
      );
      const formattedStats = frameArray.map((datapoint) => {
        return {
          ...datapoint,
          value: mappedStats.get(datapoint.timestamp / 1000) ?? 0,
        };
      });
      return { ...issue, formattedStats };
    });
  });

  pagination = keepPreviousValue(() => this.issuesResource.value()?.pagination);
  paginator = computed(() => getPaginator(this.pagination()));
  initialLoad = computed(
    () => !this.issuesResource.isLoading() && this.issuesResource.hasValue(),
  );
  // Unlike initialLoad, true once the request finishes either way.
  initialLoadComplete = computed(
    () => this.issuesResource.hasValue() || !this.issuesResource.isLoading(),
  );
  issueStatsLoading = computed(() => this.issueStatsResource.isLoading());
  issuesWithStats = computed(() => {
    const issues = this.issues();
    if (!issues) {
      return [];
    }
    return issues.map((issue) => ({
      ...issue,
      formattedStats:
        this.formattedStatsChartData().find((stat) => stat.id === issue.id)
          ?.formattedStats || [],
    }));
  });
  selectedIssues = computed(() => this.state().selectedIssues);
  issuesWithSelected = computed(() =>
    this.issuesWithStats().map((issue) => ({
      ...issue,
      isSelected: this.selectedIssues().includes(issue.id),
      projectSlug: issue.project?.slug,
    })),
  );
  areAllSelected = computed(() => {
    const issues = this.issues();
    return (
      issues && issues.length === this.selectedIssues().length && issues.length
    );
  });
  numberOfSelectedIssues = computed(() => this.selectedIssues().length);
  thereAreSelectedIssues = computed(() => this.numberOfSelectedIssues() > 0);
  allResultsSelected = computed(() => this.state().allResultsSelected);

  constructor() {
    super(initialState);
  }

  updateParams(params: DataParams) {
    // A new list drops the old selection; untracked because the page calls this from an effect
    if (JSON.stringify(params) !== JSON.stringify(untracked(this.params))) {
      this.setCancelAllOnPageSelection();
    }
    this.params.set(params);
  }

  toggleSelectOne(issueId: string) {
    const selectedIssues = this.selectedIssues();
    let updatedSelection = [];
    if (selectedIssues.includes(issueId)) {
      updatedSelection = selectedIssues.filter((issue) => issue !== issueId);
    } else {
      updatedSelection = selectedIssues.concat([issueId]);
    }
    this.setUpdateSelectedIssues(updatedSelection);
  }

  selectRange(issueIds: string[]) {
    const selectedIssues = this.selectedIssues();
    const updatedSelection = [
      ...new Set([...selectedIssues, ...issueIds]),
    ];
    this.setUpdateSelectedIssues(updatedSelection);
  }

  deselectRange(issueIds: string[]) {
    const idsToRemove = new Set(issueIds);
    const updatedSelection = this.selectedIssues().filter(
      (id) => !idsToRemove.has(id),
    );
    this.setUpdateSelectedIssues(updatedSelection);
  }

  toggleSelectAllOnPage() {
    if (this.issues()?.length === this.selectedIssues().length) {
      this.setCancelAllOnPageSelection();
    } else {
      this.setSelectAllOnPage();
    }
  }

  selectAllResults() {
    this.setAllResultsSelected();
  }

  cancelAllResultsSelection() {
    this.setCancelAllResultsSelection();
  }

  async updateStatusByIssueId(orgSlug: string, status: IssueStatusUpdate) {
    const issues = this.selectedIssues();
    if (status === "merge") {
      await this.mergeIssues(orgSlug, issues);
    } else {
      const { data, error } = await client.PUT(
        "/api/0/organizations/{organization_id_or_slug}/issues/",
        {
          params: {
            path: this.organizationsService.orgPath(orgSlug),
            query: {
              id: issues.map((issue) => parseInt(issue)),
            },
          },
          body: {
            status,
          },
        },
      );
      if (data?.status) {
        // The backend normalizes "muted" and "resolvedInNextRelease" on input
        this.setUpdateStatusByIssueIdComplete(
          issues,
          data.status as IssueStatus,
        );
      }
      if (error) {
        this.snackbar.open($localize`Error, unable to update issue`);
      }
    }
  }

  /** Assign the selected issues, or every issue matching the filters when all results are selected. */
  async assign(
    orgSlug: string,
    choice: AssigneeChoice,
    allResults?: {
      projectIds: string[];
      query?: string | null;
      start?: string;
      end?: string;
      environment?: string;
    },
  ) {
    const ids = this.selectedIssues();
    const query = allResults
      ? {
          project: allResults.projectIds?.map((id) => parseInt(id)),
          query: allResults.query,
          start: allResults.start,
          end: allResults.end,
          environment: allResults.environment
            ? [allResults.environment]
            : undefined,
        }
      : { id: ids.map((id) => parseInt(id)) };
    const { error } = await client.PUT(
      "/api/0/organizations/{organization_id_or_slug}/issues/",
      {
        params: { path: this.organizationsService.orgPath(orgSlug), query },
        body: { assignedTo: choice.value },
      },
    );
    if (error) {
      this.snackbar.open($localize`Error, unable to assign issues`);
      return;
    }
    this.setState({ selectedIssues: [], allResultsSelected: false });
    // Every match changed, including other pages, so fetch the list again.
    if (allResults) {
      this.issuesResource.reload();
      return;
    }
    this.issuesResource.update((update) =>
      update
        ? {
            ...update,
            data: update.data.map((issue) =>
              ids.includes(issue.id)
                ? { ...issue, assignedTo: choice.actor }
                : issue,
            ),
          }
        : update,
    );
  }

  async mergeIssues(orgSlug: string, issues: string[]) {
    const { error } = await client.PUT(
      "/api/0/organizations/{organization_id_or_slug}/issues/",
      {
        params: {
          path: this.organizationsService.orgPath(orgSlug),
          query: {
            id: issues.map((issue) => parseInt(issue)),
          },
        },
        body: { merge: 1 },
      },
    );
    if (error) {
      this.snackbar.open($localize`Error, unable to merge issues`);
    } else {
      this.setCancelAllOnPageSelection();
    }
    this.issuesResource.reload();
  }

  async bulkUpdateStatus(
    status: IssueStatusUpdate,
    orgSlug: string,
    projectIds: string[],
    query?: string | null,
    start?: string | undefined,
    end?: string | undefined,
    environment?: string | undefined,
  ) {
    if (status === "merge") {
      return;
    }
    const { data, error } = await client.PUT(
      "/api/0/organizations/{organization_id_or_slug}/issues/",
      {
        params: {
          path: this.organizationsService.orgPath(orgSlug),
          query: {
            project: projectIds?.map((id) => parseInt(id)),
            query,
            start,
            end,
            environment: environment ? [environment] : undefined,
          },
        },
        body: {
          status,
        },
      },
    );
    if (error) {
      this.snackbar.open($localize`Error, unable to update issue`);
    }
    if (data) {
      this.setBulkUpdateComplete(status);
    }
  }

  async deleteIssuesByIds(orgSlug: string) {
    const issues = this.selectedIssues();
    const shouldResetCursor = issues.length >= (this.issues()?.length ?? 0);
    const { error } = await client.DELETE(
      "/api/0/organizations/{organization_id_or_slug}/issues/",
      {
        params: {
          path: this.organizationsService.orgPath(orgSlug),
          query: {
            id: issues.map((issue) => parseInt(issue)),
          },
        },
      },
    );
    if (error) {
      this.snackbar.open($localize`Error, unable to delete issues`);
    } else {
      this.setDeleteByIdsComplete(shouldResetCursor);
    }
  }

  async bulkDeleteIssues(
    orgSlug: string,
    projectIds: string[],
    query?: string | null,
    start?: string | undefined,
    end?: string | undefined,
    environment?: string | undefined,
  ) {
    const { error } = await client.DELETE(
      "/api/0/organizations/{organization_id_or_slug}/issues/",
      {
        params: {
          path: this.organizationsService.orgPath(orgSlug),
          query: {
            project: projectIds?.map((id) => parseInt(id)),
            query,
            start,
            end,
            environment: environment ? [environment] : undefined,
          },
        },
      },
    );
    if (error) {
      this.snackbar.open($localize`Error, unable to delete issues`);
    } else {
      this.setBulkDeleteComplete();
    }
  }

  private setUpdateSelectedIssues(selectedIssues: string[]) {
    this.setState({
      selectedIssues,
      allResultsSelected: false,
    });
  }

  private setSelectAllOnPage() {
    const issues = this.issues();
    if (issues) {
      this.setState({
        selectedIssues: issues.map((issue) => issue.id),
      });
    }
  }

  private setCancelAllOnPageSelection() {
    this.setState({
      selectedIssues: [],
      allResultsSelected: false,
    });
  }

  private setAllResultsSelected() {
    const issues = this.issues();
    this.setState({
      allResultsSelected: true,
      selectedIssues: issues ? issues.map((issue) => issue.id) : [],
    });
  }

  private setCancelAllResultsSelection() {
    this.setState({
      allResultsSelected: false,
    });
  }

  private setUpdateStatusByIssueIdComplete(
    issueIds: string[],
    status: IssueStatus,
  ) {
    this.setState({
      selectedIssues: [],
    });
    this.issuesResource.update((update) => {
      if (update !== undefined) {
        return {
          ...update,
          data: [
            ...update.data.map((issue) =>
              issueIds.includes(issue.id) ? { ...issue, status } : issue,
            ),
          ],
        };
      }
      return update;
    });
  }

  private setBulkUpdateComplete(status: IssueStatus) {
    this.setState({
      selectedIssues: [],
      allResultsSelected: false,
    });
    this.issuesResource.update((update) => {
      if (update !== undefined) {
        return {
          ...update,
          data: [...update.data.map((issue) => ({ ...issue, status }))],
        };
      }
      return update;
    });
  }

  private setDeleteByIdsComplete(resetCursor: boolean) {
    this.setState({
      selectedIssues: [],
      allResultsSelected: false,
    });
    if (resetCursor && this.params()?.cursor) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { cursor: null },
        queryParamsHandling: "merge",
        replaceUrl: true,
      });
      return;
    }
    this.issuesResource.reload();
  }

  private setBulkDeleteComplete() {
    this.setState({
      selectedIssues: [],
      allResultsSelected: false,
    });
    if (this.params()?.cursor) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { cursor: null },
        queryParamsHandling: "merge",
        replaceUrl: true,
      });
      return;
    }
    this.issuesResource.reload();
  }
}
