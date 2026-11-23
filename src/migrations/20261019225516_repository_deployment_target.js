export async function up(knex) {
    await knex.schema.createTable(
        "repository_deployment_targets",
        (table) => {
            table.increments("id").primary();

            table.integer("repository_id")
                .notNullable()
                .references("id")
                .inTable("repositories")
                .onDelete("CASCADE");

            // GitHub Actions workflow ID.
            table.bigInteger("workflow_id").notNullable();

            table.text("branch").notNullable();

            table.integer("cluster_id")
                .notNullable()
                .references("id")
                .inTable("clusters")
                .onDelete("CASCADE");

            // Kubernetes topology ID, e.g. namespace/service-name.
            table.string("service_id").notNullable();

            table.boolean("is_active")
                .notNullable()
                .defaultTo(true);

            table.integer("created_by_user_id")
                .references("id")
                .inTable("users")
                .onDelete("SET NULL");

            table.timestamps(true, true);

            // Prevent duplicate target assignments.
            table.unique(
                [
                    "repository_id",
                    "workflow_id",
                    "branch",
                    "cluster_id",
                    "service_id",
                ],
                "uq_repo_deploy_target"
            );

            table.index(
                ["repository_id", "workflow_id", "branch"],
                "idx_repo_deploy_lookup"
            );

            table.index(
                ["cluster_id"],
                "idx_repo_deploy_cluster"
            );
        }
    );
}

export async function down(knex) {
    await knex.schema.dropTableIfExists(
        "repository_deployment_targets"
    );
}