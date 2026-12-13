import { useAdminGamesState } from "./AdminGames.state";
import { AdminGamesView } from "./AdminGamesView";
export function AdminGames() {
const props = useAdminGamesState();
return <AdminGamesView {...props} />;
}
