module.exports = {
    apps: [
      {
        name: "qrestoSoftware",
        script: "./index.js",
        cwd: "/var/www/my-project/backend", // Path to your backend directory
        watch: true, // Enable automatic restart on file changes
        env: {
          NODE_ENV: "production",
          PORT: 4173, // Backend server port
          DB_HOST: "77.37.47.232", // Update with your VPS IP
          DB_USER: "qrestoUserVps",
          DB_PASSWORD: "QrestoSqlVps@02",
          DB_NAME: "qrestodatabase",
        },
      },
      {
        name: "qrestoFrontend",
        script: "pnpm",
        args: "run dev",
        cwd: "/var/www/my-project/frontend", // Path to your frontend directory
        interpreter: "bash",
        watch: true,
        env: {
          NODE_ENV: "production",
          VITE_API_URL: "http://77.37.47.232:4173", // Backend API URL
        },
      },
    ],
  };
  