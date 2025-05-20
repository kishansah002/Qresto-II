module.exports = {
  apps: [
    {
      name: "qrestoSoftware",
      script: "./index.js",
      cwd: "/var/www/my-project/backend", // Path to your backend directory
      watch: true, // Enable automatic restart on file changes
      node_args: "--max-old-space-size=2048",  // 2GB RAM limit
      env: {
        NODE_ENV: "production",
        PORT: 3000, // Backend server port
        DB_HOST: "77.37.47.232", // Update with your VPS IP
        DB_USER: "qrestoUserVps",
        DB_PASSWORD: "QrestoSqlVps@02",
        DB_NAME: "qrestodatabase",
      },
    }
  ],
};
