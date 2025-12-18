// script.js
// Interactive dynamic load balancing (threshold-based) simulator

// Helpers
function randInt(min, max){ return Math.floor(Math.random()*(max-min+1))+min }
function sum(arr){ return arr.reduce((a,b)=>a+b,0) }
function variance(arr){
  const m = arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0
  return arr.reduce((s,x)=>s+(x-m)*(x-m),0)/Math.max(1,arr.length)
}

document.addEventListener('DOMContentLoaded', ()=> {
  const numProc = document.getElementById('numProc')
  const numTasks = document.getElementById('numTasks')
  const threshold = document.getElementById('threshold')
  const manualTasks = document.getElementById('manualTasks')
  const generateBtn = document.getElementById('generateBtn')
  const runBtn = document.getElementById('runBtn')
  const beforeTable = document.getElementById('beforeTable')
  const afterTable = document.getElementById('afterTable')
  const logBox = document.getElementById('logBox')
  const migrationsEl = document.getElementById('migrations')
  const initVarEl = document.getElementById('initVar')
  const finalVarEl = document.getElementById('finalVar')
  const cppCodeEl = document.getElementById('cppCode')
  const copyCpp = document.getElementById('copyCpp')
  const downloadReport = document.getElementById('downloadReport')

  let processors = []   // array of objects {id, tasks: [burst,...]}
  let initialLoads = []
  let finalLoads = []
  let migrationsCount = 0

  // Insert C++ code snapshot
  const cppSnapshot = `#include <iostream>
#include <vector>
#include <cstdlib>
#include <ctime>
using namespace std;
// ... (use full code provided in report)
`
  cppCodeEl.textContent = cppSnapshot

  function createProcessors(n){
    processors = []
    for(let i=0;i<n;i++) processors.push({id:i+1, tasks:[]})
  }

  function generateRandomTasks(nTasks){
    const tasks = []
    for(let i=0;i<nTasks;i++){
      tasks.push(randInt(5,25))
    }
    return tasks
  }

  function assignTasksRandomly(tasks){
    // clear processors
    processors.forEach(p=>p.tasks = [])
    tasks.forEach(t=>{
      const p = processors[randInt(0, processors.length-1)]
      p.tasks.push(t)
    })
  }

  function assignTasksManual(tasksArr){
    processors.forEach(p=>p.tasks = [])
    tasksArr.forEach((t,i)=>{
      // distribute round-robin to preserve manual sequence
      processors[i % processors.length].tasks.push(t)
    })
  }

  function getLoads(){
    return processors.map(p=>p.tasks.reduce((s,x)=>s+x,0))
  }

  function displayTables(titleBefore=true){
    const loads = getLoads()
    let beforeText = ''
    processors.forEach((p,i)=>{
      beforeText += `P${p.id} Load = ${p.tasks.reduce((s,x)=>s+x,0)}  | Tasks = [${p.tasks.join(', ')}]\n`
    })
    if(titleBefore) beforeTable.textContent = beforeText
    else afterTable.textContent = beforeText
  }

  function drawChart(canvasId, data, colors){
    const canvas = document.getElementById(canvasId)
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const barW = 40, gap = 30
    const maxH = Math.max(...data, 1)
    for(let i=0;i<data.length;i++){
      const h = (data[i]/maxH) * 180
      const x = i*(barW+gap) + 20
      const y = 210 - h
      ctx.fillStyle = colors[i % colors.length]
      ctx.fillRect(x,y,barW,h)
      ctx.fillStyle = '#000'
      ctx.font = '14px Arial'
      ctx.fillText(`P${i+1}`, x+8, 230)
      ctx.fillText(`${data[i]}`, x+6, y-6)
    }
  }

  function log(msg){
    const d = document.createElement('div')
    d.textContent = msg
    logBox.prepend(d)
  }

  function runBalancer(th){
    migrationsCount = 0
    logBox.innerHTML = ''
    // copy processors array (we will modify)
    // We'll repeatedly find max and min load processors and move first task from max->min
    while(true){
      const loads = processors.map(p=>p.tasks.reduce((s,x)=>s+x,0))
      const maxLoad = Math.max(...loads)
      const minLoad = Math.min(...loads)
      const maxI = loads.indexOf(maxLoad)
      const minI = loads.indexOf(minLoad)
      if(maxLoad - minLoad <= th) break
      if(processors[maxI].tasks.length === 0) break
      // choose a task to move: choose the largest to make big impact,
      // or choose first; here we move the first (FIFO style) for simplicity
      const task = processors[maxI].tasks.shift()
      processors[minI].tasks.push(task)
      migrationsCount++
      log(`Migrated task (${task}) from P${processors[maxI].id} → P${processors[minI].id}`)
      // safety: avoid infinite loop
      if(migrationsCount > 5000) { log('Stopped: too many migrations'); break }
    }
    return migrationsCount
  }

  // Buttons
  generateBtn.addEventListener('click', ()=>{
    const p = Math.max(1, Math.min(32, parseInt(numProc.value)||4))
    const t = Math.max(1, Math.min(500, parseInt(numTasks.value)||12))
    createProcessors(p)
    let tasks = []
    if(manualTasks.value.trim()){
      // parse manual
      tasks = manualTasks.value.split(',').map(x=>parseInt(x.trim())).filter(x=>!isNaN(x) && x>0)
      if(tasks.length === 0){
        alert('Manual task list invalid. Use numbers separated by commas.')
        return
      }
      assignTasksManual(tasks)
    } else {
      tasks = generateRandomTasks(t)
      assignTasksRandomly(tasks)
    }
    initialLoads = getLoads()
    displayTables(true)
    drawChart('initialCanvas', initialLoads, ['#ff8a8a','#ffd08a','#ffe88a','#bfffa6','#9fd6ff'])
    beforeTable.scrollTop = 0
    // clear after views
    afterTable.textContent = ''
    document.getElementById('finalCanvas').getContext('2d').clearRect(0,0,420,260)
    migrationsEl.textContent = '0'
    initVarEl.textContent = variance(initialLoads).toFixed(2)
    finalVarEl.textContent = '-'
    logBox.innerHTML = ''
  })

  runBtn.addEventListener('click', ()=>{
    if(processors.length === 0){
      alert('Generate tasks first (click "Generate Random Tasks" or provide manual tasks).')
      return
    }
    const th = Math.max(0, parseInt(threshold.value) || 10)
    // capture initial loads for chart (if user didn't press Generate recently)
    initialLoads = getLoads()
    // run balancer
    const migrations = runBalancer(th)
    finalLoads = getLoads()
    displayTables(false)
    drawChart('finalCanvas', finalLoads, ['#8fbfff','#8ad9ff','#a1ffeb','#c6ffa1','#f7ffa1'])
    drawChart('initialCanvas', initialLoads, ['#ff8a8a','#ffd08a','#ffe88a','#bfffa6','#9fd6ff'])
    migrationsEl.textContent = migrations
    initVarEl.textContent = variance(initialLoads).toFixed(2)
    finalVarEl.textContent = variance(finalLoads).toFixed(2)
  })

  copyCpp.addEventListener('click', ()=>{
    navigator.clipboard.writeText(cppSnapshot).then(()=> alert('C++ code copied to clipboard'))
  })

  downloadReport.addEventListener('click', ()=>{
    const header = 'Dynamic Load Balancing — Simulation Report\\n\\n'
    const body = `Initial Loads: ${initialLoads.join(', ')}\\nFinal Loads: ${finalLoads.join(', ')}\\nMigrations: ${migrationsCount}\\n`
    const blob = new Blob([header+body], {type:'text/plain'})
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'DLB_report.txt'
    a.click()
  })

  // Auto-generate initial view once
  generateBtn.click()
})