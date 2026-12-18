/** Line engravings at the edge of the destination links. */
function Vienna() {
  return (
    <>
      <g opacity=".5">
        <path d="M0 114h12V96h9v8h8V83h3l3-15 4 15h4v12l8-7 13 7v-8h13l7 7h8v22H0zM122 116V78h11V68l6-6 12 10v14h8V71l7-23 8 23h3v44z" />
        <path d="M32 85v19m6-19v13m129-48V36m-5 40h9" />
      </g>
      <path fill="#0e1e31" d="M63 117V91l5-22 4 14 9-15 8-37 2 25 4-34 2-14 2 14 5 34 2-21 5 32 10 11 4-24 5 24 27 10 2 29z" />
      <path d="M88 116V66l4-8 5-33 5 33 5 8v50M97 7V1m-3 5h6M91 61l6-11 6 11m-13 5h15M89 78h17M90 83h15m-16 15h17M76 114V86l6-13 5 13m-13 1 8-29 6 23m21 32V84l6-12 5 12v31M73 98h14m20 0h13m1-10 32 8m-26-13 23 8M65 92v19m6-24v27M95 75V63l2-5 2 5v12M94 96V86l3-3 3 3v10m-8 19v-10l5-5 5 5v10m11-20v-9l2-4 2 4v9m-38 0v-6l3-5 2 5v6" />
      <path fill="#0b1829" d="M34 117v-17h4l3-11 3 9h13l2-8 5 8h8v19zm87 0V95h7l3-6 6 6h17l8 9h13v13z" />
      <path d="M34 102h38m49 0h52m-53 3h56m-134 0h29" />
      {[42,48,54,60,66,78,84,111,117,125,131,137,143,149,155,161].map(x =>
        <path key={x} d={`M${x} 116v-7q1-4 3 0v7`} />)}
    </>
  );
}

function Vegas() {
  return (
    <>
      <g opacity=".68">
        <circle cx="69" cy="83" r="30" />
        <circle cx="69" cy="83" r="28.6" />
        {Array.from({length: 20}, (_,i) =>
          <g key={i} transform={`rotate(${i * 18} 69 83)`}>
            <path strokeWidth=".45" d="M69 83L65 54M69 83l4-29" />
            <circle cx="69" cy="52" r="1.35" fill="currentColor" />
          </g>)}
        <path d="M55 116l14-33 14 33M61 116l8-33 9 33M56 112h23" />
      </g>
      <path opacity=".36" d="M93 92L65 19l37 69m9-2 51-74-43 84M26 102L12 46l29 60" />
      <path fill="#211b1c" d="M20 116V99h5V86h4v11h6v-7h5v23h7v-8l10-4 13 6v9h9V99l6-5 8 5v17h4V75l11-6 7 4v43h22V80l20-10 13 6v40z" />
      <path d="M31 106h7m60-26 10-5v40m-10-30 10-5m-10 10 10-5m-10 10 10-5m-10 10 10-5m-10 10 10-5m2-30v42m32-32v33m3-35v28m3-29v20m3-22v17m3-19v21m3-24v23" />
      <path fill="#211b1c" d="M112 116l9-62-4-5-2-6 6-3 2-4 1-19 2 19 2 4 6 3-2 6-4 5 10 62h-8l-6-45-5 45z" />
      <path d="M124 19V5m-5 37h11m-15 3h19m-17 3h15m-12 3h9m-8 4h7m-12 60 8-59 10 59m-12-80h5" />
      <path fill="#241d1f" d="M0 116l40-20 12 20zm137 0v-11l16-9 13 8 7-4v16z" />
      <path d="M14 116l26-20-9 20m9-20-2 20m106-9 9-5 8 6m-17 4 9-6 8 6M59 107l9 4m-9 0 8 4" />
    </>
  );
}

export function Skyline({ id }: { id: string }) {
  return (
    <svg className="city-skyline" viewBox="0 0 174 116" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth=".85" strokeLinejoin="round" strokeLinecap="round">
      {id === 'vienna' ? <Vienna /> : id === 'vegas' && <Vegas />}
    </svg>
  );
}
