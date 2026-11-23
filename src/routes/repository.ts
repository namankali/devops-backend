import express, { NextFunction, Response } from "express"
import { authenticator } from "../middlewares/authenticator"
import { isAdmin } from "../middlewares/isAdmin"
import { CustomRequest } from "../utils/interfaces"
import { ActionRequest } from "../utils/types"

import { RepositoryDeploymentTarget } from "../controllers/repo_dep_targets"

const router = express.Router()
const repo_dep_target = new RepositoryDeploymentTarget()

router.post("/v1/repo/dep/targets", [authenticator, isAdmin], async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
        let data: Partial<ActionRequest> = {
            body: req.body,
            req: req.data
        }
        const result = await repo_dep_target.insert_relation_controller(data)

        return res.status(result.status).send(result)
    } catch (error) {
        next(error)
    }

})
router.get("/v1/repo/dep/targets", [authenticator, isAdmin], async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
        let data: Partial<ActionRequest> = {
            body: req.body,
            req: req.data
        }
        const result = await repo_dep_target.get_all(data)

        return res.status(result.status).send(result)
    } catch (error) {
        next(error)
    }

})
router.get("/v1/rdt/:id", [authenticator, isAdmin], async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
        let data: Partial<ActionRequest> = {
            body: req.body,
            req: req.data,
            params: req.params
        }
        const result = await repo_dep_target.get_single(data)

        return res.status(result.status).send(result)
    } catch (error) {
        next(error)
    }

})
router.get("/v1/default/rdt", [authenticator, isAdmin], async (req: CustomRequest, res: Response, next: NextFunction) => {
    try {
        let data: Partial<ActionRequest> = {
            body: req.body,
            req: req.data,
            params: req.params
        }
        const result = await repo_dep_target.default_data(data)

        return res.status(result.status).send(result)
    } catch (error) {
        next(error)
    }

})

export default router