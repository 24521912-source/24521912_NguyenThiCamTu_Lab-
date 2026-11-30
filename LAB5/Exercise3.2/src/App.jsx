import { MessageSquare } from 'lucide-react';
import styles from './App.module.css';

export default function App() {
    return (
        <main className={styles.app}>
            <header className={styles.header}>
                <MessageSquare aria-hidden="true" size={28} />
                <h1 className={styles.title}>Support Message Console</h1>
            </header>
            <p className={styles.lead}>
                Send support messages after explicit human approval.
            </p>
        </main>
    );
}
