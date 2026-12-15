import { IconButton, Navigation } from 'bubblgum';
import { IconLayoutDashboard, IconTemplate, IconHistory, IconLock, IconFolders, IconSettings, IconPlus } from '@tabler/icons-react';

const pages = [
    { value: 'dashboard', label: 'Tasks', icon: IconLayoutDashboard },
    { value: 'templates', label: 'Templates', icon: IconTemplate },
    { value: 'executions', label: 'Executions', icon: IconHistory },
    { value: 'vault', label: 'Vault', icon: IconLock },
    { value: 'cabinets', label: 'Cabinets', icon: IconFolders },
] as const;

type Page = typeof pages[number]['value'] | 'settings' | 'editor';

interface Props {
    currentScreen: Page;
    onNavigate: (screen: Page) => void;
    onNewTask: () => void;
}

export default function WorkspaceHeader({ currentScreen, onNavigate, onNewTask }: Props) {
    if (currentScreen === 'editor') return null;
    return <header className="workspace-head">
        <button className="workspace-brand" data-testid="sidebar-dashboard" onClick={() => onNavigate('dashboard')} title="Dashboard (Alt/Option + 1)">
            <img src="/figranium_icon.svg" className="theme-logo" alt="" /> Browsers
        </button>
        <div className="workspace-links">
            <Navigation label="Workspace" items={pages} value={currentScreen} onChange={page => onNavigate(page as Page)} />
        </div>
        <div className="workspace-actions">
            {currentScreen !== 'dashboard' && <IconButton label="New Task" title="New Task (Alt/Option + N)" icon={IconPlus} onClick={onNewTask} />}
            <IconButton label="Settings" title="Settings (Alt/Option + 5)" icon={IconSettings} variant="secondary" pressed={currentScreen === 'settings'} onClick={() => onNavigate('settings')} />
        </div>
    </header>;
}
