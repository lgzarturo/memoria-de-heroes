import GameBoard from "@/components/GameBoard";

export default function Home() {
  return (
    <>
      <GameBoard />
      <footer className="px-4 py-3 text-center text-sm">
        <a
          href="https://www.appsutiles.dev/casos/mira-el-juego"
          className="underline underline-offset-4"
        >
          Sobre Memoria de Héroes
        </a>
      </footer>
    </>
  );
}
