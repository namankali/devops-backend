import { GetAIWorkflow, GetAIWorkflowOutput } from "../../utils/interfaces"

const db = require("./db")
const table = "github_events"


interface InsertEvent {
    repo_id: number,
    event: string,
    payload: string,
    delivery_id: string,
    source_type: string
}

const insert_github_event = async (data: InsertEvent) => {
    return db(table)
        .insert({
            repository_id: data.repo_id,
            event_type: data.event,
            payload: data.payload,
            delivery_id: data.delivery_id,
            source_type: data.source_type
        })
        .onConflict("delivery_id")
        .ignore();
};

const check_delivery = async (delivery_id: string, source: string) => {
    try {
        const query = db.select(["*"]).from(table).where({
            "delivery_id": delivery_id,
            "source_type": source
        }).first()

        return await query
    } catch (error) {
        throw error
    }
}

const pipeline_stats = async () => {
    try {
        let query = db.raw(`
                with cte as (
                    select DISTINCT on (payload -> 'workflow_run' ->> 'id')
                        (payload -> 'workflow_run' ->> 'id'):: BIGINT as run_id
                    from github_events
                    where event_type = 'workflow_run'
                    order by (payload -> 'workflow_run' ->> 'id'), (payload -> 'workflow_run' ->> 'created_at') DESC
                )
                select count(*) as total_builds from cte
            `)

        let query_2 = db.raw(`
                    with cte as (
                        select DISTINCT on (payload -> 'workflow_run' ->> 'id')
                            (payload -> 'workflow_run' ->> 'id')::BIGINT as run_id
                        from github_events
                        where event_type = 'workflow_run'
                        and (payload -> 'workflow_run' ->> 'conclusion') != 'success'
                    )
                    SELECT count(*) as failed_builds from cte
                `)

        const result = await query
        const result_2 = await query_2

        return {
            total_builds: result.rows[0].total_builds,
            failed_builds: result_2.rows[0].failed_builds,
        }
    } catch (error) {
        throw error
    }
}

const build_info_query = async () => {
    try {
        const query = db.raw(`
            SELECT DISTINCT on (payload -> 'workflow_run' ->> 'id')
                (payload -> 'workflow_run' ->> 'id'):: bigint as id,
                (payload -> 'workflow_run' ->> 'run_number'):: int as run_id,
                (payload -> 'repository' ->> 'name') as repo_name,
                (payload -> 'workflow_run' ->> 'updated_at') as created_at,
                CASE 
                    WHEN (payload -> 'workflow_run' ->> 'status') = 'queued' THEN 'running'
                    WHEN (payload -> 'workflow_run' ->> 'status') = 'in_progress' THEN 'running'
                    WHEN (payload -> 'workflow_run' ->> 'status') = 'completed' AND (payload -> 'workflow_run' ->> 'conclusion') = 'failure' THEN 'failed'
                    WHEN (payload -> 'workflow_run' ->> 'status') = 'completed' AND (payload -> 'workflow_run' ->> 'conclusion') = 'success' THEN 'success'
                    WHEN (payload -> 'workflow_run' ->> 'status') = 'completed' AND (payload -> 'workflow_run' ->> 'conclusion') = 'cancelled' THEN 'cancelled'
                    ELSE 'default'
                END as status
            FROM github_events
            where event_type = 'workflow_run'
            order by (payload -> 'workflow_run' ->> 'id'), (payload -> 'workflow_run' ->> 'updated_at') DESC 
        `)
        const result = await query
        return result.rows
    } catch (error) {
        throw error
    }
}

const branch_build_info_query = async () => {
    try {
        const query = db.raw(`
                SELECT DISTINCT on (payload -> 'workflow_run' ->> 'id')
                    (payload -> 'workflow_run' ->> 'id'):: bigint as id,
                    (payload -> 'workflow_run' ->> 'run_number') as run_number,
                    EXTRACT(EPOCH from (
                        (payload -> 'workflow_run' ->> 'updated_at'):: TIMESTAMP - (payload -> 'workflow_run' ->> 'run_started_at'):: TIMESTAMP
                    )) as duration,
                    (payload -> 'workflow' ->> 'name') as pipeline,
                    CASE 
                        When (payload -> 'workflow_run' ->> 'conclusion') = 'failure' THEN 'failed'
                        WHEN (payload -> 'workflow_run' ->> 'conclusion') = 'success' THEN 'success'
                        WHEN (payload -> 'workflow_run' ->> 'conclusion') = 'cancelled' THEN 'cancelled'
                        else 'default'
                    END as state,
                    (payload -> 'workflow_run' ->> 'status') as status
                from github_events
                where event_type = 'workflow_run' and (payload -> 'workflow_run' ->> 'head_branch') in ('main', 'development')
                order by (payload -> 'workflow_run' ->> 'id'), (payload -> 'workflow_run' ->> 'updated_at') desc
            `)
        const result = await query
        return result.rows
    } catch (error) {
        throw error
    }
}

const build_duration_by_date = async () => {
    try {
        const query = db.raw(`
                select DISTINCT on (payload -> 'workflow_run' ->> 'id')
                    to_char((payload -> 'workflow_run' ->> 'run_started_at')::TIMESTAMP, 'Mon DD') as date,
                    EXTRACT(EPOCH from ((payload -> 'workflow_run' ->> 'updated_at')::TIMESTAMP - (payload -> 'workflow_run' ->> 'run_started_at'):: TIMESTAMP)) as duration
                from github_events
                where event_type = 'workflow_run' and (payload -> 'workflow_run' ->> 'head_branch') = 'main'
                order by (payload -> 'workflow_run' ->> 'id'), (payload -> 'workflow_run' ->> 'updated_at') desc
            `)

        const result = await query
        return result.rows
    } catch (error) {
        throw error
    }
}

const data_for_ai_workflow = async (data: GetAIWorkflow): Promise<GetAIWorkflowOutput[]> => {
    try {
        const query = db.raw(`
                with cte as (
                    SELECT DISTINCT on (payload -> 'workflow_job' ->> 'id')
                        (payload -> 'workflow_job' ->> 'id'):: BIGINT as id,
                        (payload -> 'workflow_job' ->> 'run_id'):: BIGINT as run_id,
                        (payload -> 'workflow_job' ->> 'name') as job_name,
                        (payload -> 'workflow_job' ->> 'steps') as steps,
                        (payload -> 'workflow_job' ->> 'head_branch') as head_branch,
                        (payload -> 'workflow_job' ->> 'conclusion') as conclusion,
                        (payload -> 'workflow_job' ->> 'completed_at'):: TIMESTAMP as completed_at,
                        (payload -> 'workflow_job' ->> 'started_at'):: TIMESTAMP as started_at,
                        (payload -> 'repository' ->> 'name') as repo_name,
                        (payload -> 'repository' ->> 'description') as repo_description,
                        (payload -> 'repository' ->> 'commits_url') as commits_url,
                        (payload -> 'repository' ->> 'compare_url') as compare_url,
                        (payload -> 'repository' -> 'owner' ->> 'type') as parent_type,
                        id:: INTEGER as db_id
                    FROM github_events as ge
                    WHERE ge.event_type = 'workflow_job'
                    AND (ge.payload -> 'workflow_job' ->> 'head_branch') = '${data.branch_name}' 
                    order by
                        (payload -> 'workflow_job' ->> 'id'),
                        CASE
                        WHEN (payload -> 'workflow_job' ->> 'status') = 'completed' THEN 0
                        ELSE 1
                        END
                    )
                SELECT
                    *
                FROM cte
                    ORDER by cte.db_id DESC;
            `)

        const result = await query
        return result.rows
    } catch (error) {
        throw error
    }
}

const get_repo_build_status = async (repo_name: string | string[], branch_name: string = "", count: boolean = false, build: string = "total") => {
    try {
        let query;
        const __query_ = Array.isArray(repo_name)
            ? `WHERE payload->'repository'->>'name' in (${repo_name.map((repo) => `'${repo}'`)})`
            : `WHERE payload->'repository'->>'name' = '${repo_name}'`
        const __query = Array.isArray(repo_name)
            ? `AND payload->'repository'->>'name' in ${repo_name.map((repo) => `'${repo}'`)}`
            : `AND payload->'repository'->>'name' = '${repo_name}'`

        const branch_filter = branch_name
            ? `AND (payload -> 'workflow_run' ->> 'head_branch') = '${branch_name}'`
            : ""

        const build_type = build === "failed"
            ? `AND payload -> 'workflow_run' ->> 'conclusion' = 'failure'`
            : build === "success"
                ? `AND payload -> 'workflow_run' ->> 'conclusion' = 'success'`
                : ""
        if (count) {
            query = db.raw(`
                    with cte as(
                        select DISTINCT on (payload -> 'workflow_run' ->> 'id')
                          (payload -> 'workflow_run' ->> 'id') as run_id,
                          (payload -> 'workflow_run' ->> 'run_number')::int AS run_number,
                          payload -> 'workflow_run' ->> 'run_attempt' AS run_attempt,
                          payload -> 'workflow_run' ->> 'name' AS workflow_run_name,
                          payload -> 'repository' ->> 'name' AS repo_name,
                          payload -> 'workflow_run' ->> 'head_branch' AS branch,
                          payload -> 'workflow_run' ->> 'head_sha' AS commit_sha,
                          payload -> 'workflow_run' ->> 'display_title' AS display_title,
                          payload -> 'workflow_run' ->> 'created_at' AS created_at,
                          payload -> 'workflow_run' ->> 'updated_at' AS updated_at,
                          payload -> 'workflow_run' ->> 'conclusion' AS status
                        From github_events
                        ${__query_}
                        ${branch_filter}
                        ${build_type}
                        order by (payload -> 'workflow_run' ->> 'id'), (payload -> 'workflow_run' ->> 'updated_at')::timestamptz DESC
                        )


                    select 
                        count("run_id"),
                        cte.repo_name,
                        json_agg(
                        json_build_object(
                              'run_id', run_id,
                                'run_number', run_number,
                                'run_attempt', run_attempt,
                                'workflow_run_name', workflow_run_name,
                                'branch', branch,
                                'commit_sha', commit_sha,
                                'display_title', display_title,
                                'created_at', created_at,
                                'updated_at', updated_at,
                                'status', status
                        ) order by cte.updated_at desc
                      ) as builds
                    from cte
                    GROUP by cte.repo_name
                `)
        } else {
            query = db.raw(`
                SELECT
                  id,
                  (payload->'workflow_run'->>'id')::bigint AS run_id,
                  payload->'workflow_run'->>'status' AS status,
                  payload->'workflow'->>'name' AS workflow_name,
                  payload->'workflow_run'->>'conclusion' AS conclusion,
                  payload->'workflow_run'->>'head_sha' AS commit_sha,
                  payload->'workflow_run'->>'head_branch' AS branch,
                  payload->'workflow_run'->>'created_at' AS created_at
                FROM github_events
                WHERE event_type = 'workflow_run'
                  ${__query}
                  ${branch_name}
                ORDER BY
                  (payload->'workflow_run'->>'updated_at')::timestamptz DESC
                LIMIT 1;
            `)
        }

        const result = await query
        return result.rows
    } catch (error) {
        throw error
    }
}


const build_success_rate_query = async () => {
    try {
        const query = db.raw(`
            WITH latest_runs AS (
                SELECT DISTINCT ON (payload -> 'workflow_run' ->> 'id')
                    (payload -> 'workflow_run' ->> 'id')::BIGINT AS run_id,
                    payload -> 'workflow_run' ->> 'conclusion' AS conclusion
                FROM github_events
                WHERE event_type = 'workflow_run'
                ORDER BY
                    payload -> 'workflow_run' ->> 'id',
                    (payload -> 'workflow_run' ->> 'updated_at')::TIMESTAMPTZ DESC
            )
            SELECT
                COUNT(*) FILTER (
                    WHERE conclusion = 'success'
                ) AS successful_runs,

                COUNT(*) FILTER (
                    WHERE conclusion = 'failure'
                ) AS failed_runs,

                COUNT(*) FILTER (
                    WHERE conclusion IN ('success', 'failure')
                ) AS total_runs,

                ROUND(
                    (
                        COUNT(*) FILTER (
                            WHERE conclusion = 'success'
                        ) * 100.0
                        /
                        NULLIF(
                            COUNT(*) FILTER (
                                WHERE conclusion IN ('success', 'failure')
                            ),
                            0
                        )
                    ),
                    1
                ) AS success_rate
            FROM latest_runs;
        `);

        const result = await query;

        return result.rows[0];
    } catch (error) {
        throw error;
    }
};

const get_workflow_runs_for_recovery = async (
    windowHours: number = 2
) => {
    if (!Number.isInteger(windowHours) || windowHours <= 0) {
        throw new Error("windowHours must be a positive integer");
    }

    const query = db.raw(
        `
        WITH completed_runs AS (
            SELECT DISTINCT ON (
                ge.repository_id,
                ge.payload -> 'workflow_run' ->> 'id',
                COALESCE(
                    ge.payload -> 'workflow_run' ->> 'run_attempt',
                    '1'
                )
            )
                ge.repository_id AS repo_id,

                COALESCE(
                    ge.payload -> 'repository' ->> 'full_name',
                    ge.payload -> 'repository' ->> 'name'
                ) AS repo_name,

                (ge.payload -> 'workflow_run' ->> 'id')::BIGINT
                    AS run_id,

                COALESCE(
                    NULLIF(
                        ge.payload -> 'workflow_run' ->> 'run_attempt',
                        ''
                    )::INTEGER,
                    1
                ) AS run_attempt,

                COALESCE(
                    NULLIF(
                        ge.payload -> 'workflow_run' ->> 'workflow_id',
                        ''
                    )::BIGINT,
                    NULLIF(
                        ge.payload -> 'workflow' ->> 'id',
                        ''
                    )::BIGINT
                ) AS workflow_id,

                (ge.payload -> 'workflow_run' ->> 'run_number')::INTEGER
                    AS run_number,

                COALESCE(
                    ge.payload -> 'workflow_run' ->> 'name',
                    ge.payload -> 'workflow' ->> 'name'
                ) AS workflow_name,

                ge.payload -> 'workflow_run' ->> 'status'
                    AS run_status,

                ge.payload -> 'workflow_run' ->> 'conclusion'
                    AS conclusion,

                ge.payload -> 'workflow_run' ->> 'created_at'
                    AS created_at,

                ge.payload -> 'workflow_run' ->> 'run_started_at'
                    AS run_started_at,

                ge.payload -> 'workflow_run' ->> 'updated_at'
                    AS completed_at,

                ge.payload -> 'workflow_run' ->> 'head_branch'
                    AS branch,

                ge.payload -> 'workflow_run' ->> 'head_sha'
                    AS commit_sha,

                ge.payload -> 'workflow_run' ->> 'html_url'
                    AS html_url,

                ge.delivery_id

            FROM github_events AS ge

            WHERE ge.event_type = 'workflow_run'
              AND ge.payload ->> 'action' = 'completed'
              AND ge.payload -> 'workflow_run' ->> 'status' = 'completed'
              AND NULLIF(
                  ge.payload -> 'workflow_run' ->> 'updated_at',
                  ''
              ) IS NOT NULL

              AND (
                  ge.payload -> 'workflow_run' ->> 'updated_at'
              )::TIMESTAMPTZ >=
                  NOW() - (?::INTEGER * INTERVAL '1 hour')

            ORDER BY
                ge.repository_id,
                ge.payload -> 'workflow_run' ->> 'id',
                COALESCE(
                    ge.payload -> 'workflow_run' ->> 'run_attempt',
                    '1'
                ),
                (
                    ge.payload -> 'workflow_run' ->> 'updated_at'
                )::TIMESTAMPTZ DESC,
                ge.delivery_id DESC
        )

        SELECT
            repo_id,
            repo_name,
            run_id,
            run_attempt,
            workflow_id,
            run_number,
            workflow_name,
            run_status,
            conclusion,
            created_at,
            run_started_at,
            completed_at,

            EXTRACT(
                EPOCH FROM (
                    NULLIF(run_started_at, '')::TIMESTAMPTZ
                    - NULLIF(run_started_at, '')::TIMESTAMPTZ
                )
            ) AS unused_duration_check,

            CASE
                WHEN NULLIF(run_started_at, '') IS NOT NULL
                THEN EXTRACT(
                    EPOCH FROM (
                        completed_at::TIMESTAMPTZ
                        - run_started_at::TIMESTAMPTZ
                    )
                )::DOUBLE PRECISION
                ELSE NULL
            END AS duration,

            EXTRACT(
                EPOCH FROM completed_at::TIMESTAMPTZ
            )::DOUBLE PRECISION AS timestamp,

            branch,
            commit_sha,
            html_url,
            ga.user_id

        FROM completed_runs
        LEFT JOIN LATERAL (
            select user_id from github_accounts 
            where id = (
                select github_account_id from repositories
                where id = completed_runs.repo_id
            )
        ) as ga on TRUE
        ORDER BY completed_at::TIMESTAMPTZ ASC
        `,
        [windowHours]
    );

    const result = await query;
    return result.rows;
};


export {
    insert_github_event,
    check_delivery,
    pipeline_stats,
    build_info_query,
    branch_build_info_query,
    build_duration_by_date,
    data_for_ai_workflow,
    get_repo_build_status,
    build_success_rate_query,
    get_workflow_runs_for_recovery
}