import { readCatalog } from "./_components/catalog";
import { Scrapbook } from "./_components/Scrapbook";

export const revalidate = 60;

export default async function Home() {
  return (
    <main>
      <h1 className="sr-only">journey ngaren</h1>
      <Scrapbook pages={await readCatalog()} />
    </main>
  );
}
