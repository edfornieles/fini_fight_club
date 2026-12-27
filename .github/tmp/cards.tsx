import { createRoot } from "react-dom/client";
import { Portrait, PortraitCanvas } from "../../src/components/three/RunPortraits";
import FiniStage from "../../src/components/three/FiniStage";
import { roster } from "../../src/game/run/roster";
const big = [2078, 1034, 1083, 1, 1003, 1029, 1251];
createRoot(document.getElementById("root")!).render(<>{roster.map((f) => <div className="c" key={f.tokenId}><Portrait f={{ tokenId: f.tokenId }} />{f.name}</div>)}{big.map((id) => <div className="c" key={"s" + id}><FiniStage tokenId={id} interactive={false} compact clip="fin_happy_idle" />stage {id}</div>)}<PortraitCanvas /></>);
