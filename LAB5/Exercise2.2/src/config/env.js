function required(env, name) {
    const value = env[name]?.trim();

    if (!value) {
        throw new Error(`${name} is required.`);
    }

    return value;
}

export function loadEnv(env = process.env) {
    const port = Number(env.PORT ?? 3002);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('PORT must be a valid port number.');
    }

    return {
        port,

        mongodbUri: required(env, 'MONGODB_URI'),

        pusher: {
            appId: required(env, 'PUSHER_APP_ID'),
            key: required(env, 'PUSHER_KEY'),
            secret: required(env, 'PUSHER_SECRET'),
            cluster: required(env, 'PUSHER_CLUSTER')
        },

        firebase: {
            projectId: required(env, 'FIREBASE_PROJECT_ID')
        }
    };
}