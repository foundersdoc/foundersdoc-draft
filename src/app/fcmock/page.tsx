import FactCheck from "../cosec/fact-check/FactCheck";
import "../cosec/cosec.css";
export default function P() {
  return (
    <div className="cs fc-page">
      <header className="fc-hero"><div className="fc-wrap"><span className="fc-brand">FOUNDERS DOC</span><h1>Cosec <span>fact-check</span></h1><p>What the records could not prove. Read what we found, answer, add any document or picture that helps, and press Submit.</p></div></header>
      <main className="fc-wrap fc-main"><FactCheck token="x" /></main>
    </div>
  );
}
