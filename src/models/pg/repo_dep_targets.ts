import moment from "moment";
const table_name = "repository_deployment_targets"

const db = require("./db")

const insert_relation = async (data: any) => {
    try {
        const query = db(table_name).insert(data)
        const result = await query
        return result
    } catch (error) {
        throw error
    }
}

const get_all_by_user_id = async (data: any) => {
    try {
        let query = db.select([
            `${table_name}.id`,
            `${table_name}.repository_id`,
            `${table_name}.workflow_id`,
            `${table_name}.branch`,
            `${table_name}.cluster_id`,
            `${table_name}.service_id`,
            `${table_name}.is_active`,
            "repositories.name as repo_name"
        ]).from(table_name).where({
            [`${table_name}.created_by_user_id`]: data.user_id,
            [`${table_name}.is_active`]: true
        }).leftJoin('repositories', "repositories.id", `${table_name}.repository_id`)

        if (data.hasOwnProperty("id")) {
            query = query.andWhere("id", data.id)
        }

        return await query
    } catch (error) {
        throw error
    }
}

const get_details_by_repository_id = async (repository_id: number) => {
    const query = db.select([
        `${table_name}.cluster_id`,
        `${table_name}.service_id`,
    ]).from(table_name).where('repository_id', repository_id).first()
    return query
}


export { insert_relation, get_all_by_user_id, get_details_by_repository_id }