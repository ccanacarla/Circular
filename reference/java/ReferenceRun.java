import dbvis.motionrugs.data.DataPoint;
import dbvis.motionrugs.strategies.HilbertCurveStrategy;
import dbvis.motionrugs.gui.PNGWriter;
import java.nio.file.*;
import java.io.*;
import java.util.*;

// Headless driver: original ordering, palette mapper and PNG writer, unchanged.
// CSV reading and Commons Math 3.6.1 LEGACY percentile calculation reproduced here
// to avoid requiring external dependencies. This driver is not from the authors.
public class ReferenceRun {
 public static void main(String[] args) throws Exception {
  DataPoint[][] points=new DataPoint[2000][151]; double[] speeds=new double[2000*151]; int k=0;
  try(BufferedReader rd=Files.newBufferedReader(Path.of(args[0]))) {
   String[] h=rd.readLine().split(","); List<String> headers=Arrays.asList(h); int fi=headers.indexOf("frame"),ii=headers.indexOf("id"),xi=headers.indexOf("x"),yi=headers.indexOf("y"),vi=headers.indexOf("speed");
   for(String line;(line=rd.readLine())!=null;) {String[] a=line.split(","); int f=Integer.parseInt(a[fi]),i=Integer.parseInt(a[ii]); DataPoint p=new DataPoint(Double.parseDouble(a[xi]),Double.parseDouble(a[yi]),i); double v=Double.parseDouble(a[vi]); p.putValue("speed",v); points[f][i]=p; speeds[k++]=v; }
  }
  if(k!=speeds.length)throw new IllegalStateException("Dataset size mismatch");
  Arrays.sort(speeds); Double[] decs=new Double[9];
  for(int i=0;i<9;i++){double pos=((i+1)*10.0/100.0)*(speeds.length+1); int lo=(int)Math.floor(pos); decs[i]=speeds[lo-1]+(pos-lo)*(speeds[lo]-speeds[lo-1]);}
  HilbertCurveStrategy h=new HilbertCurveStrategy(); h.setHilbertOrder(100); DataPoint[][] order=h.getOrderedValues(points);
  try(OutputStream out=Files.newOutputStream(Path.of("java_ranks.bin"))) {for(DataPoint[] f:order)for(DataPoint p:f)out.write(p.getId());}
  Files.writeString(Path.of("java_deciles.json"),Arrays.toString(decs));
  PNGWriter.drawAndSaveRugs(order,speeds[0],speeds[speeds.length-1],decs,"speed","fishdatashort","Hilbert curve");
  System.out.println("Deciles: "+Arrays.toString(decs));
 }
}
