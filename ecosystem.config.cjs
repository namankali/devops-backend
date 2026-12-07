module.exports = {
    apps: [
        {
            name: "devops-backend",
            script: "dist/liver/bin.js",
            instances: 2,
            exec_mode: "cluster",
            autorestart: true,
            watch: false,
            max_memory_restart: "450M",
            limit: true,
            kill_timeout: 10000,
            listen_timeout: 10000,
            wait_ready: false,
            env: {
                NODE_ENV: "development"
            }
        }
    ]
}