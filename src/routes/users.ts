import express, { NextFunction, Request, Response } from "express"
import { UserController } from "../controllers/users"
import { authenticator } from "../middlewares/authenticator"
import { CustomRequest } from "../utils/interfaces"
import { isAdmin } from "../middlewares/isAdmin"
import { ActionRequest } from "../utils/types"

const router = express.Router()
const userController = new UserController()
router.post("/v1/signup", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        let data = { ...req.body }

        const result = await userController.signup(data)

        res.status(result.status).send(result)
    } catch (error) {
        next(error)
    }
})

router.post("/v1/login", async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        let data = { ...req.body }

        const result = await userController.signin(data)

        if (!result.success || !result.data) {
            res.status(result.status).send(result);
            return
        }

        const cookieOptions = {
            httpOnly: true,
            // secure: process.env.NODE_ENV === 'production',
            secure: true,
            sameSite: 'strict' as const,
            path: '/',
        };

        res.cookie("refresh-token", result.data["refresh_token"], {
            ...cookieOptions,
            maxAge: 8 * 60 * 60 * 1000
        })

        res.cookie("x-access-token", result.data["x-access-token"], {
            ...cookieOptions,
            maxAge: 2 * 60 * 60 * 1000,
        })

        res.status(result.status).send(result)
    } catch (error) {
        next(error)
    }
})

router.patch(
    "/v1/signout",
    authenticator,
    async (req: CustomRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            let data = { ...req.body };
            data.req = req.data

            const result = await userController.signout(data)

            res.clearCookie("refresh-token", {
                httpOnly: false,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                path: '/'
            });

            res.clearCookie("x-access-token", {
                httpOnly: false,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                path: '/'
            })

            res.status(result.status).send(result)
        } catch (error) {
            next(error)
        }
    });

router.get("/v1/profile",
    [authenticator, isAdmin],
    async (req: CustomRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            let data: Partial<ActionRequest> = {
                body: req.body,
                req: req.data
            }

            const result = await userController.profile(data)
            res.status(result.status).send(result)
        } catch (error) {
            next(error)
        }
    })

router.post("/v1/logout",
    [authenticator],
    async (req: CustomRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            let data: Partial<ActionRequest> = {
                body: req.body,
                req: req.data
            }

            const result = await userController.signout(data)
            res.status(result.status).send(result)
        } catch (error) {
            next(error)
        }
    })

router.post(
    "/v1/refresh",
    authenticator,
    async (req: CustomRequest, res: Response, next: NextFunction) => {
        try {
            let data = { ...req.body }
            data.req = req.data

            const result = await userController.refresh(data)
            res.status(result.status).send(result)

        } catch (error) {
            next(error)
        }
    }
)

// router.post(
//     "/v1/add/team",
//     authenticator,
//     async (req: CustomRequest, res: Response, next: NextFunction) => {
//         try {
//             let data = { ...req.body }
//             data.req = req.data

//             const result = await userController.add_team(data)

//         } catch (error) {
//             next(error)
//         }
//     }
// )

// router.post(
//     "/v1/add/member",
//     authenticator,
//     async (req: CustomRequest, res: Response, next: NextFunction) => {
//         try {
//             let data = { ...req.body }
//             data.req = req.data

//             // const result = await 

//         } catch (error) {
//             next(error)
//         }
//     }
// )

router.post(
    "/v1/add_member",
    [authenticator, isAdmin],
    async (req: CustomRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            let data = { ...req.body }
            data.req = req.data

            const result = await userController.add_member(data)

            res.status(result.status).send(result)
        } catch (error) {
            next(error)
        }
    })


export default router