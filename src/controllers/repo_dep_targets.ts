import { ApiResponse } from "../utils/types";
import { throwError } from "./common";

import { get_all_by_user_id, insert_relation } from "../models/pg/repo_dep_targets"
import { ResponseBuilder } from "../utils/responseBuilder";
import { get_all_repos } from "../models/pg/repositories";
import { cluster_data_by_user_id } from "../models/pg/clusters";
import axios from "axios";
import { GITHUB_ENCRYPTION_KEY, GITHUB_TOKEN } from "../helper/configHelper";
import { get_github_account_details } from "../models/pg/github";
import { decryptGithubToken } from "../helper/secret_functions";
import { ClusterConnectionService } from "../services/clusterConnection.service";
import { KubernetesServices } from "../services/kubernetes.service";

export class RepositoryDeploymentTarget {
    private clusterConnectionService = new ClusterConnectionService()
    constructor() { }

    async insert_relation_controller(data: any): Promise<ApiResponse<void>> {
        try {
            let promises: any[] = []
            for (let obj of data.body.targets) {
                promises.push(insert_relation({
                    repository_id: data.body.repository_id,
                    workflow_id: data.body.workflow_id,
                    branch: data.body.branch,
                    cluster_id: obj.cluster_id,
                    service_id: obj.service_id,
                    created_by_user_id: data.req.user_id
                }))
            }
            await Promise.all(promises)
            // console.log("data inserted", insert_data)
            return new ResponseBuilder<void>()
                .setSignature("AI-DEVOPS")
                .success(undefined, "Signed up successfully", 200);
        } catch (error: any) {
            console.error("GitHub error:", error?.response?.data || error)

            throw throwError(
                error?.response?.data?.message ||
                error.message ||
                "GitHub integration failed"
            )
        }
    }
    async get_all(data: any): Promise<ApiResponse<void>> {
        try {
            const result = await get_all_by_user_id({ user_id: data.req.user_id })
            return new ResponseBuilder<void>()
                .setSignature("AI-DEVOPS")
                .success(result, "Signed up successfully", 200);
        } catch (error: any) {
            console.error("GitHub error:", error?.response?.data || error)

            throw throwError(
                error?.response?.data?.message ||
                error.message ||
                "GitHub integration failed"
            )
        }
    }
    async get_single(data: any): Promise<ApiResponse<void>> {
        try {
            const result = await get_all_by_user_id({ user_id: data.req.user_id, id: data.params.id })
            return new ResponseBuilder<void>()
                .setSignature("AI-DEVOPS")
                .success(result, "Signed up successfully", 200);
        } catch (error: any) {
            console.error("GitHub error:", error?.response?.data || error)

            throw throwError(
                error?.response?.data?.message ||
                error.message ||
                "GitHub integration failed"
            )
        }
    }
    async default_data(data: any): Promise<ApiResponse<any>> {
        try {
            const user_id = Number(data?.req?.user_id);

            if (!Number.isSafeInteger(user_id) || user_id <= 0) {
                throw new Error("A valid authenticated user is required.");
            }

            const { Octokit } = await import("@octokit/rest");

            // Fetch existing mappings, repositories, and registered clusters.
            const [
                existing_mappings,
                repos,
                clusters,
            ] = await Promise.all([
                get_all_by_user_id({ user_id }),
                get_all_repos(user_id),
                cluster_data_by_user_id(user_id),
            ]);

            // Get the user's GitHub token from the existing secure storage.
            const account = await get_github_account_details({ user_id });

            if (!account?.access_token) {
                throw new Error("No GitHub account is configured for this user.");
            }

            const token = decryptGithubToken(
                {
                    content: account.access_token,
                    iv: account.iv,
                    tag: account.tag,
                },
                GITHUB_ENCRYPTION_KEY
            );

            const octokit = new Octokit({ auth: token });

            // Fetch workflows and branch names for each repository.
            const repository_options = await Promise.all(
                repos.map(async (repo: any) => {
                    const [owner, repo_name] = repo.repo_fullname.split("/");

                    if (!owner || !repo_name) {
                        throw new Error(
                            `Invalid repository full name: ${repo.repo_fullname}`
                        );
                    }

                    const [workflows, branches] = await Promise.all([
                        octokit.paginate(
                            "GET /repos/{owner}/{repo}/actions/workflows",
                            {
                                owner,
                                repo: repo_name,
                                per_page: 100,
                            }
                        ),
                        octokit.paginate(
                            "GET /repos/{owner}/{repo}/branches",
                            {
                                owner,
                                repo: repo_name,
                                per_page: 100,
                            }
                        ),
                    ]);

                    if (
                        !Number.isSafeInteger(Number(repo.repository_id)) ||
                        Number(repo.repository_id) <= 0
                    ) {
                        throw new Error(
                            `Missing internal repository_id for ${repo.repo_fullname}. ` +
                            "Update get_all_repos() to return repositories.id."
                        );
                    }

                    return {
                        repository_id: Number(repo.repository_id),
                        github_repo_id: String(repo.github_repo_id),
                        repo_name: repo.repo_name,
                        repo_fullname: repo.repo_fullname,
                        default_branch: repo.default_branch,
                        is_private: repo.is_private,

                        branches: branches.map((branch: any) => ({
                            name: branch.name,
                        })),

                        workflows: workflows.map((workflow: any) => ({
                            workflow_id: workflow.id,
                            name: workflow.name,
                            path: workflow.path,
                            state: workflow.state,
                            html_url: workflow.html_url,
                        })),
                    };
                })
            );

            // Keep the cluster identifiers consistent with clusters.id.
            const cluster_options = await Promise.all(
                clusters.map(async (cluster: any) => {
                    const cluster_option = {
                        cluster_id: cluster.id,
                        display_name: cluster.display_name,
                        environment: cluster.environment,
                        ...(cluster.provider
                            ? { provider: cluster.provider }
                            : {}),
                        services: [] as any[],
                        services_loaded: false,
                    };

                    try {
                        const kc = await this.clusterConnectionService.connect(
                            cluster.id
                        );
                        const kubernetesServices = new KubernetesServices(kc);
                        const services_data = await kubernetesServices.getServices("all");

                        cluster_option.services = services_data.map(
                            (service: any) => ({
                                // Stable identifier matching topology's namespace/name convention
                                service_id: `${service.namespace}/${service.name}`,

                                // Fields for display and filtering
                                service_name: service.name,
                                namespace: service.namespace,
                                active: service.active,
                                created_at: service.created,
                            })
                        );

                        cluster_option.services_loaded = true;
                    } catch (error) {
                        console.error(
                            `Failed to load Kubernetes services for cluster ${cluster.id}:`,
                            error
                        );
                    }

                    return cluster_option;
                })
            );

            const mapping_options = existing_mappings.map((mapping: any) => ({
                id: mapping.id,
                repository_id: mapping.repository_id,
                workflow_id: mapping.workflow_id,
                branch: mapping.branch,
                cluster_id: mapping.cluster_id,
                service_id: mapping.service_id,
                is_active: mapping.is_active ?? true,
            }));

            const final_result = {
                repositories: repository_options,
                clusters: cluster_options,
                existing_mappings: mapping_options,

            };

            return new ResponseBuilder<any>()
                .setSignature("AI-DEVOPS")
                .success(
                    final_result,
                    "Deployment mapping form data loaded successfully",
                    200
                );
        } catch (error: any) {
            console.error(
                "Deployment mapping data error:",
                error?.response?.data || error?.message || error
            );

            throw throwError(
                error?.response?.data?.message ||
                error?.message ||
                "Failed to load deployment mapping form data"
            );
        }
    }
}