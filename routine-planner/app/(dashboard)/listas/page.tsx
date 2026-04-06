import { getLists } from "@/lib/actions/actions";
import { ListsView } from "@/components/lists/ListsView";

export default async function ListasPage() {
  const lists = await getLists();
  return (
    <div className="h-full">
      <ListsView lists={lists} />
    </div>
  );
}
