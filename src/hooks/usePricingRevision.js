'use client';
import {useEffect,useState} from 'react';
export function usePricingRevision(){const [revision,setRevision]=useState(0);useEffect(()=>{const refresh=()=>setRevision(x=>x+1);window.addEventListener('pricing-expired',refresh);window.addEventListener('focus',refresh);return()=>{window.removeEventListener('pricing-expired',refresh);window.removeEventListener('focus',refresh)}},[]);return revision;}
