import React from 'react';
import ReactDOM from 'react-dom/client';
import {HashRouter} from 'react-router-dom';
import {App} from './App';
import './styles.css';
if(location.hash.includes('desktop=')||sessionStorage.getItem('officeDesktop')){
  setInterval(()=>fetch('/alive',{method:'POST',headers:{'X-Office':sessionStorage.getItem('officeDesktop')||''}}).catch(()=>{}),15000);
}
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><HashRouter><App/></HashRouter></React.StrictMode>);
