
import {
    initializeApp,
    getApps,
} from 'firebase/app';

import {
    getAuth,
    GoogleAuthProvider,
} from 'firebase/auth';

export function getFirebaseServices() {
    const config = {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId:
            import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };

    const requiredFields = [
        'apiKey',
        'authDomain',
        'projectId',
        'appId',
    ];

    const missingFields = requiredFields.filter(
        (field) => !config[field]?.trim(),
    );

    if (missingFields.length > 0) {
        throw new Error('Firebase configuration is missing.');
    }

    const existingApp = getApps().find(
        (app) => app.name === '[DEFAULT]',
    );

    const app = existingApp ?? initializeApp(config);

    return {
        auth: getAuth(app),
        provider: new GoogleAuthProvider(),
    };
}
