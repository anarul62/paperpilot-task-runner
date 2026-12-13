import { useAdminPanelPageState } from "./AdminPanelPage.state";
import { AdminPanelPageView } from "./AdminPanelPageView";
export function AdminPanelPage() {
const props = useAdminPanelPageState();
return <AdminPanelPageView {...props} />;
}
