require("dotenv").config()
import ms, { StringValue } from "ms"
import { error } from "node:console"
const ACCESS_TOKEN_SECRET = (() => {
    const secret = process.env.ACCESS_TOKEN_SECRET
    if (!secret) throw new Error("Missing Access token secret")
    return secret
})()

const JWT_SECRET = (() => {
    const jwt_secret = process.env.JWT_SECRET
    if (!jwt_secret) throw new Error("Missing jwt secret")
    return jwt_secret
})()

const ENCRYPTION_IV = (() => {
    const encrypt_iv = process.env.ENCRYPTION_IV
    if (!encrypt_iv) throw new Error("Missing jwt secret")
    return encrypt_iv
})()

const ENCRYPTION_ALGO = (() => {
    const encrypt_algo = process.env.ENCRYPTION_ALGO
    if (!encrypt_algo) throw new Error("Missing jwt secret")
    return encrypt_algo
})()

const ENCRYPTION_SECRET = (() => {
    const encrypt_secret = process.env.ENCRYPTION_SECRET
    if (!encrypt_secret) throw new Error("Missing jwt secret")
    return encrypt_secret
})()

const ACCESS_TOKEN_EXPIRES_IN = (() => {
    const expires_in = process.env.ACCESS_TOKEN_EXPIRES_IN
    if (!expires_in) throw new Error("Missing jwt secret")

    const parsed = ms(expires_in as StringValue);
    if (typeof parsed !== "number") {
        throw new Error("Invalid ACCESS_TOKEN_EXPIRES_IN format");
    }

    return expires_in as StringValue
})()

const JWT_EXPIRES_IN = (() => {
    const expires_in = process.env.JWT_EXPIRES_IN
    if (!expires_in) throw new Error("Missing jwt secret")

    const parsed = ms(expires_in as StringValue);
    if (typeof parsed !== "number") {
        throw new Error("Invalid JWT_EXPIRES_IN format");
    }

    return expires_in as StringValue
})()

const PEPPER = (() => {
    const pepper = process.env.PEPPER
    if (!pepper) throw new Error("Missing pepper")
    return pepper
})()

const SALT_ROUNDS = (() => {
    const rounds = process.env.SALT_ROUNDS
    if (!rounds) throw new Error("Missing pepper")
    return rounds
})()

const GITHUB_BASE_URL = (() => {
    const api = process.env.GITHUB_BASE_URL
    if (!api) throw new Error("Missing GITHUB_BASE_URL")
    return api
})()

const PYTHON_MSRV = (() => {
    const token = process.env.PYTHON_MSRV
    if (!token) throw new Error("Missing PYTHON_MSRV")
    return token
})()

const GITHUB_TOKEN = (() => {
    const token = process.env.GITHUB_TOKEN
    if (!token) throw new Error("Missing GITHUB_TOKEN")
    return token
})()

const GITHUB_TOKEN_ORG = (() => {
    const token = process.env.GITHUB_TOKEN_ORG
    if (!token) throw new Error("Missing GITHUB_TOKEN_ORG")
    return token
})()

const GITHUB_ENCRYPTION_KEY_LENGTH = (() => {
    const token = process.env.GITHUB_ENCRYPTION_KEY_LENGTH
    if (!token) throw new Error("Missing GITHUB_ENCRYPTION_KEY_LENGTH")
    return token
})()

const GITHUB_ENCRYPTION_ALGO = (() => {
    const algo = process.env.GITHUB_ENCRYPTION_ALGO
    if (!algo) throw new Error("Missing GITHUB_ENCRYPTION_ALGO")
    return algo
})()

const REDIS_HOST = (() => {
    const algo = process.env.REDIS_HOST
    if (!algo) throw new Error("Missing REDIS HOST")
    return algo
})()
const REDIS_PORT = (() => {
    const algo = process.env.REDIS_PORT
    if (!algo) throw new Error("Missing REDIS_PORT")
    return algo
})()
const REDIS_PASSWORD = (() => {
    const algo = process.env.REDIS_PASSWORD
    if (!algo) throw new Error("Missing REDIS PASSWORD")
    return algo
})()

const WEBHOOK_HOST = (() => {
    const algo = process.env.WEBHOOK_HOST
    if (!algo) throw new Error("Missing WEBHOOK HOST")
    return algo
})()
const GITHUB_ENCRYPTION_KEY = (() => {
    if (!process.env.GITHUB_ENCRYPTION_KEY) throw error("Key not found!!!")
    const key = Buffer.from(process.env.GITHUB_ENCRYPTION_KEY, "base64")
    if (!key) throw new Error("Missing GITHUB_ENCRYPTION_KEY")
    return key
})()

const ACCESS_TOKEN_ISSUER = (() => {
    const issuer = process.env.ACCESS_TOKEN_ISSUER
    if (!issuer) {
        throw new Error("ACCESS_TOKEN_ISSUER is not configured");
    }
    return issuer
})()

export {
    ACCESS_TOKEN_SECRET,
    JWT_SECRET,
    JWT_EXPIRES_IN,
    ENCRYPTION_IV,
    ENCRYPTION_ALGO,
    ENCRYPTION_SECRET,
    ACCESS_TOKEN_EXPIRES_IN,
    PEPPER,
    SALT_ROUNDS,
    GITHUB_BASE_URL,
    GITHUB_TOKEN,
    GITHUB_TOKEN_ORG,
    GITHUB_ENCRYPTION_KEY_LENGTH,
    GITHUB_ENCRYPTION_ALGO,
    GITHUB_ENCRYPTION_KEY,
    PYTHON_MSRV,
    REDIS_HOST,
    REDIS_PORT,
    REDIS_PASSWORD,
    WEBHOOK_HOST,
    ACCESS_TOKEN_ISSUER
}