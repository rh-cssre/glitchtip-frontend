import { computed, inject, Injectable, signal } from "@angular/core";
import { components } from "src/app/api/api-schema";
import { OrganizationsService } from "src/app/api/organizations.service";
import { client } from "src/app/shared/api/api";
import { apiErrorMessage } from "src/app/shared/api/api-errors";
import { apiResource } from "src/app/shared/api/api-resource-factory";

export type SsoProvider = components["schemas"]["OrganizationSocialAppSchema"];
export type SsoProviderIn = components["schemas"]["OrganizationSocialAppIn"];
export type SsoProviderUpdateIn =
  components["schemas"]["OrganizationSocialAppUpdateIn"];

export interface SsoMutationError {
  message: string;
  /** Create was refused because the organization's plan lacks custom SSO. */
  planLimited: boolean;
}

@Injectable({ providedIn: "root" })
export class SsoService {
  #orgService = inject(OrganizationsService);

  // Set by the pages rather than read from the active org, so this root
  // service doesn't refetch (and 403 for members) on every org switch.
  #orgSlug = signal<string | null>(null);
  #resource = apiResource(this.#orgSlug, (slug) => ({
    url: "/api/0/organizations/{organization_id_or_slug}/social-apps/",
    options: { params: { path: this.#orgService.orgPath(slug) } },
  }));
  providers = computed(() => this.#resource.value() ?? []);
  loaded = computed(() => this.#resource.hasValue());
  loadError = computed(() => !!this.#resource.error());

  setOrganization(slug: string | null) {
    this.#orgSlug.set(slug);
  }

  async create(
    payload: SsoProviderIn,
  ): Promise<{ provider: SsoProvider } | { error: SsoMutationError }> {
    const { data, error, response } = await client.POST(
      "/api/0/organizations/{organization_id_or_slug}/social-apps/",
      { params: { path: this.#path() }, body: payload },
    );
    if (data) {
      this.#resource.reload();
      return { provider: data };
    }
    return {
      error: {
        message: apiErrorMessage(error, response, this.#fallback()),
        // The only create 403 a manager can hit is the plan check.
        planLimited: response.status === 403,
      },
    };
  }

  async update(id: number, payload: SsoProviderUpdateIn) {
    const { data, error, response } = await client.PUT(
      "/api/0/organizations/{organization_id_or_slug}/social-apps/{social_app_id}/",
      {
        params: { path: { ...this.#path(), social_app_id: id } },
        body: payload,
      },
    );
    if (data) {
      this.#resource.reload();
      return null;
    }
    return apiErrorMessage(error, response, this.#fallback());
  }

  async delete(id: number) {
    const { error, response } = await client.DELETE(
      "/api/0/organizations/{organization_id_or_slug}/social-apps/{social_app_id}/",
      { params: { path: { ...this.#path(), social_app_id: id } } },
    );
    if (response.ok) {
      this.#resource.reload();
      return null;
    }
    return apiErrorMessage(error, response, this.#fallback());
  }

  #path() {
    return this.#orgService.orgPath(this.#orgSlug()!);
  }

  #fallback() {
    return $localize`Something went wrong. Please try again.`;
  }
}
